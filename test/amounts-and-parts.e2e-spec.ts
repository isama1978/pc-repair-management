import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('Importes y repuestos (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let clientId: string;
  let partId: string;
  const run = `AP-${Date.now()}`;
  const tokens: Record<string, string> = {};
  const userIds: string[] = [];

  const insert = async (sql: string, params: unknown[]): Promise<string> => {
    const rows: { id: string }[] = await dataSource.query(
      `${sql} RETURNING id`,
      params,
    );
    return rows[0].id;
  };

  const send = (
    method: 'get' | 'post' | 'patch' | 'delete',
    url: string,
    body: object = {},
    user = 'admin',
  ) =>
    request(app.getHttpServer())
      [method](url)
      .set('Authorization', `Bearer ${tokens[user]}`)
      .send(body);

  const orderData = () => ({
    clientId,
    equipmentType: 'PC',
    brand: 'Dell',
    reportedFailure: 'No enciende',
    laborCost: 100,
  });

  // Orden en diagnóstico, lista para recibir repuestos.
  const createOrder = async () => {
    const { body } = await send('post', '/orders', orderData()).expect(201);
    const id = body.id as string;
    await send('patch', `/orders/${id}/status`, {
      status: 'DIAGNOSTICANDO',
      notes: 'prueba',
    }).expect(200);
    return id;
  };

  const addPart = async (orderId: string, quantity: number) => {
    await send('post', `/orders/${orderId}/parts`, { partId, quantity }).expect(
      201,
    );
    const { body } = await send('get', `/orders/${orderId}/parts`).expect(200);
    return body.at(-1).id as string;
  };

  const state = async (orderId: string) => {
    const [row] = await dataSource.query(
      `SELECT total_amount::float AS total,
              (SELECT stock FROM inventory WHERE id = $2) AS stock,
              (SELECT count(*)::int FROM order_parts WHERE order_id = $1) AS parts
       FROM repair_orders WHERE id = $1`,
      [orderId, partId],
    );
    return row;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0);
    dataSource = app.get(DataSource);

    const jwt = app.get(JwtService, { strict: false });
    for (const [name, role] of [
      ['admin', 'ADMIN'],
      ['tech', 'TECH'],
    ]) {
      const id = await insert(
        `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, 'x', 'Prueba', $2)`,
        [`${run}-${name}@example.com`, role],
      );
      userIds.push(id);
      tokens[name] = await jwt.signAsync({ sub: id });
    }
    clientId = await insert(
      `INSERT INTO clients (full_name, dni) VALUES ('Prueba', $1)`,
      [run],
    );
    partId = await insert(
      `INSERT INTO inventory (sku, name_key, stock, unit_price) VALUES ($1, 'RAM', 10, 50.25)`,
      [run],
    );
  }, 30_000);

  beforeEach(() =>
    dataSource.query('UPDATE inventory SET stock = 10 WHERE id = $1', [partId]),
  );

  afterAll(async () => {
    await dataSource?.query('DELETE FROM repair_orders WHERE client_id = $1', [
      clientId,
    ]);
    await dataSource?.query(
      'DELETE FROM stock_movements WHERE part_id IN (SELECT id FROM inventory WHERE sku LIKE $1)',
      [`${run}%`],
    );
    await dataSource?.query('DELETE FROM inventory WHERE sku LIKE $1', [
      `${run}%`,
    ]);
    await dataSource?.query('DELETE FROM clients WHERE id = $1', [clientId]);
    await dataSource?.query('DELETE FROM users WHERE id = ANY($1)', [userIds]);
    await app?.close();
  });

  describe('total', () => {
    it('siempre es mano de obra más repuestos', async () => {
      const id = await createOrder();
      expect((await state(id)).total).toBe(100);

      const orderPartId = await addPart(id, 2);
      expect((await state(id)).total).toBe(200.5);

      await send('patch', `/orders/${id}`, {
        laborCost: 80.1,
        notes: 'descuento',
      }).expect(200);
      expect((await state(id)).total).toBe(180.6);

      await send('delete', `/orders/${id}/parts/${orderPartId}`).expect(200);
      expect((await state(id)).total).toBe(80.1);
    });

    it('no se puede enviar a mano', async () => {
      await send('post', '/orders', { ...orderData(), totalAmount: 1 }).expect(
        400,
      );
      const id = await createOrder();
      await send('patch', `/orders/${id}`, {
        totalAmount: 1,
        notes: 'prueba',
      }).expect(400);
      expect((await state(id)).total).toBe(100);
    });

    it('rechaza una mano de obra negativa y lo explica', async () => {
      const { body } = await send('post', '/orders?lang=es', {
        ...orderData(),
        laborCost: -5,
      }).expect(400);
      expect(body.message).toBe('La mano de obra no puede ser negativa.');
    });
  });

  describe('quitar un repuesto', () => {
    it('repone el stock y deja los demás repuestos', async () => {
      const id = await createOrder();
      const first = await addPart(id, 3);
      await send('post', `/orders/${id}/parts`, { partId, quantity: 2 }).expect(
        201,
      );

      const { body } = await send(
        'delete',
        `/orders/${id}/parts/${first}`,
      ).expect(200);

      expect(body).toMatchObject({
        totalAmount: 200.5,
        parts: [{ quantity: 2 }],
      });
      expect(await state(id)).toEqual({ total: 200.5, stock: 8, parts: 1 });
    });

    it('pedirlo varias veces a la vez repone el stock una sola vez', async () => {
      const id = await createOrder();
      const orderPartId = await addPart(id, 4);

      const responses = await Promise.all(
        Array.from({ length: 5 }, () =>
          send('delete', `/orders/${id}/parts/${orderPartId}`),
        ),
      );

      expect(responses.map((r) => r.status).sort()).toEqual([
        200, 404, 404, 404, 404,
      ]);
      expect(await state(id)).toEqual({ total: 100, stock: 10, parts: 0 });
    });

    it('no permite quitar el repuesto de otra orden', async () => {
      const [id, otherId] = [await createOrder(), await createOrder()];
      const orderPartId = await addPart(id, 1);

      const { body } = await send(
        'delete',
        `/orders/${otherId}/parts/${orderPartId}?lang=es`,
      ).expect(404);

      expect(body.message).toBe(
        'El repuesto especificado no pertenece a esta orden.',
      );
      expect((await state(id)).parts).toBe(1);
    });

    it('respeta los permisos y el estado de la orden', async () => {
      const id = await createOrder();
      const orderPartId = await addPart(id, 1);
      const url = `/orders/${id}/parts/${orderPartId}`;

      await send('delete', url, {}, 'tech').expect(403);
      await dataSource.query(
        `UPDATE repair_orders SET status = 'ENTREGADO' WHERE id = $1`,
        [id],
      );
      await send('delete', url).expect(400);
      expect(await state(id)).toMatchObject({ stock: 9, parts: 1 });
    });
  });

  describe('cantidades', () => {
    it.each([0, -5, 1.5, '3', null])(
      'rechaza %p en ajustes y en órdenes',
      async (quantity) => {
        const id = await createOrder();

        for (const action of ['increase', 'decrease']) {
          await send('patch', `/inventory/${partId}/${action}`, {
            quantity,
            reason: 'prueba',
          }).expect(400);
        }
        await send('post', `/orders/${id}/parts`, { partId, quantity }).expect(
          400,
        );

        expect(await state(id)).toMatchObject({ stock: 10, parts: 0 });
      },
    );
  });

  describe('stock mínimo', () => {
    it.each([
      [7, 7],
      [0, 0],
      [undefined, 2],
    ])('al indicar %p se guarda %p', async (minStockAlert, saved) => {
      const sku = `${run}-MIN-${minStockAlert}`;
      await send('post', '/inventory', {
        sku,
        nameKey: 'x',
        category: 'x',
        stock: 5,
        unitPrice: 1,
        minStockAlert,
      }).expect(201);

      const [row] = await dataSource.query(
        'SELECT min_stock_alert FROM inventory WHERE sku = $1',
        [sku],
      );
      expect(row.min_stock_alert).toBe(saved);
    });

    it('no puede ser negativo', async () => {
      await send('patch', `/inventory/${partId}`, {
        minStockAlert: -1,
      }).expect(400);
    });
  });
});
