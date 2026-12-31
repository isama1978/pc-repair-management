import { INestApplication, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { WorkOrderRepository } from '../src/modules/orders/domain/work-order.repository';

describe('Transacciones y concurrencia (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let token: string;
  let userId: string;
  let clientId: string;
  let partId: string;
  const run = `TX-${Date.now()}`;

  const insert = async (sql: string, params: unknown[]): Promise<string> => {
    const rows: { id: string }[] = await dataSource.query(
      `${sql} RETURNING id`,
      params,
    );
    return rows[0].id;
  };

  const createOrder = (status = 'REPARANDO') =>
    insert(
      `INSERT INTO repair_orders
         (client_id, equipment_type, brand, reported_failure, status, labor_cost, total_amount)
       VALUES ($1, 'PC', 'Dell', 'No enciende', $2, 100, 100)`,
      [clientId, status],
    );

  const send = (method: 'post' | 'patch', url: string, body: object) =>
    request(app.getHttpServer())
      [method](url)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  const addPart = (orderId: string, quantity = 1) =>
    send('post', `/orders/${orderId}/parts`, { partId, quantity });

  const state = async (orderId: string) => {
    const [row] = await dataSource.query(
      `SELECT o.status, o.total_amount::float AS total,
              (SELECT stock FROM inventory WHERE id = $2) AS stock,
              (SELECT count(*)::int FROM order_parts WHERE order_id = o.id) AS parts,
              (SELECT count(*)::int FROM order_history WHERE order_id = o.id) AS history
       FROM repair_orders o WHERE o.id = $1`,
      [orderId, partId],
    );
    return row;
  };

  const count = (responses: { status: number }[], status: number) =>
    responses.filter((response) => response.status === status).length;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    // Con un puerto abierto, los pedidos simultáneos llegan al mismo servidor.
    await app.listen(0);

    dataSource = app.get(DataSource);
    const email = `${run}@example.com`;
    userId = await insert(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, 'x', 'Prueba', 'ADMIN')`,
      [email],
    );
    clientId = await insert(
      `INSERT INTO clients (full_name, dni) VALUES ('Prueba', $1)`,
      [run],
    );
    partId = await insert(
      `INSERT INTO inventory (sku, name_key, stock, unit_price) VALUES ($1, 'RAM', 10, 50)`,
      [run],
    );
    token = await app
      .get(JwtService, { strict: false })
      .signAsync({ sub: userId, email, role: 'ADMIN' });
  }, 30_000);

  beforeEach(() =>
    dataSource.query('UPDATE inventory SET stock = 10 WHERE id = $1', [partId]),
  );

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await dataSource?.query('DELETE FROM repair_orders WHERE client_id = $1', [
      clientId,
    ]);
    await dataSource?.query(
      'DELETE FROM stock_movements WHERE part_id IN (SELECT id FROM inventory WHERE id = $1)',
      [partId],
    );
    await dataSource?.query('DELETE FROM inventory WHERE id = $1', [partId]);
    await dataSource?.query('DELETE FROM clients WHERE id = $1', [clientId]);
    await dataSource?.query('DELETE FROM users WHERE id = $1', [userId]);
    await app?.close();
  });

  it('un alta rechazada no descuenta stock ni deja el repuesto cargado', async () => {
    const orderId = await createOrder('ENTREGADO');

    await addPart(orderId, 3).expect(400);

    expect(await state(orderId)).toMatchObject({ stock: 10, parts: 0 });
  });

  it('30 altas simultáneas no cuelgan la API ni venden más stock del que hay', async () => {
    const orderId = await createOrder();

    // Más pedidos que conexiones tiene el pool (10).
    const responses = await Promise.all(
      Array.from({ length: 30 }, () => addPart(orderId)),
    );

    expect(count(responses, 201)).toBe(10);
    expect(count(responses, 400)).toBe(20);
    expect(await state(orderId)).toMatchObject({
      stock: 0,
      parts: 10,
      total: 600,
    });
  }, 20_000);

  it('altas en órdenes distintas descuentan bien el mismo repuesto', async () => {
    const orders = await Promise.all([createOrder(), createOrder()]);

    await Promise.all(
      orders.flatMap((id) => [addPart(id), addPart(id), addPart(id)]),
    );

    for (const id of orders) {
      expect(await state(id)).toMatchObject({ stock: 4, parts: 3, total: 250 });
    }
  });

  it('cancelar varias veces a la vez repone el stock una sola vez', async () => {
    const orderId = await createOrder();
    await addPart(orderId, 4).expect(201);

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        send('patch', `/orders/${orderId}/cancel`, { reason: 'prueba' }),
      ),
    );

    expect(count(responses, 200)).toBe(1);
    expect(count(responses, 400)).toBe(4);
    expect(await state(orderId)).toMatchObject({
      status: 'CANCELADO',
      stock: 10,
      parts: 0,
      history: 2, // el repuesto agregado y la cancelación
    });
  });

  it('los ajustes manuales simultáneos no se pisan', async () => {
    const responses = await Promise.all([
      ...Array.from({ length: 5 }, () =>
        send('patch', `/inventory/${partId}/increase`, {
          quantity: 2,
          reason: 'compra',
        }),
      ),
      ...Array.from({ length: 5 }, () =>
        send('patch', `/inventory/${partId}/decrease`, {
          quantity: 1,
          reason: 'rotura',
        }),
      ),
    ]);

    expect(count(responses, 200)).toBe(10);
    const [{ stock }] = await dataSource.query(
      'SELECT stock FROM inventory WHERE id = $1',
      [partId],
    );
    expect(stock).toBe(15);
  });

  it('si falla el historial, el cambio de estado se deshace', async () => {
    const orderId = await createOrder();
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest
      .spyOn(app.get(WorkOrderRepository, { strict: false }), 'saveHistory')
      .mockRejectedValueOnce(new Error('fallo simulado'));

    await send('patch', `/orders/${orderId}/status`, {
      status: 'TESTEANDO',
      notes: 'Cambio de prueba',
    }).expect(500);

    expect(await state(orderId)).toMatchObject({
      status: 'REPARANDO',
      history: 0,
    });
  });
});
