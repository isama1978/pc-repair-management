import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('Ciclo de vida de una orden (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let clientId: string;
  let partId: string;
  const run = `LC-${Date.now()}`;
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
    method: 'get' | 'post' | 'patch',
    url: string,
    body: object = {},
    user = 'owner',
  ) =>
    request(app.getHttpServer())
      [method](url)
      .set('Authorization', `Bearer ${tokens[user]}`)
      .send(body);

  const reason = 'El cliente no aceptó el presupuesto';

  const createOrder = async () => {
    const { body } = await send('post', '/orders', {
      clientId,
      equipmentType: 'PC',
      brand: 'Dell',
      reportedFailure: 'No enciende',
      laborCost: 100,
    }).expect(201);
    return body.id as string;
  };

  const setStatus = (id: string, status: string, user = 'owner') =>
    send(
      'patch',
      `/orders/${id}/status?lang=es`,
      { status, notes: 'prueba' },
      user,
    );

  const advance = async (id: string, ...statuses: string[]) => {
    for (const status of statuses) await setStatus(id, status).expect(200);
  };

  const statusOf = async (id: string): Promise<string> => {
    const [row] = await dataSource.query(
      'SELECT status FROM repair_orders WHERE id = $1',
      [id],
    );
    return row.status;
  };

  const stock = async (): Promise<number> => {
    const [row] = await dataSource.query(
      'SELECT stock FROM inventory WHERE id = $1',
      [partId],
    );
    return row.stock;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    dataSource = app.get(DataSource);

    const jwt = app.get(JwtService, { strict: false });
    for (const [name, role] of [
      ['owner', 'TECH'],
      ['other', 'TECH'],
      ['admin', 'ADMIN'],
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
      `INSERT INTO inventory (sku, name_key, stock, unit_price) VALUES ($1, 'RAM', 10, 50)`,
      [run],
    );
  }, 30_000);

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
    await dataSource?.query('DELETE FROM users WHERE id = ANY($1)', [userIds]);
    await app?.close();
  });

  it('recorre una reparación completa hasta la entrega', async () => {
    const id = await createOrder();
    await advance(id, 'DIAGNOSTICANDO', 'PRESUPUESTADO', 'REPARANDO');
    await send('post', `/orders/${id}/parts`, { partId, quantity: 1 }).expect(
      201,
    );
    await advance(id, 'TESTEANDO', 'LISTO');
    await send('patch', `/orders/${id}/deliver`).expect(200);

    expect(await statusOf(id)).toBe('ENTREGADO');
    const { body } = await send('get', `/orders/${id}/history`).expect(200);
    expect(body).toHaveLength(8);
    expect(body[0]).toMatchObject({
      previousStatus: 'LISTO',
      newStatus: 'ENTREGADO',
    });

    // Una orden entregada es definitiva.
    await setStatus(id, 'REPARANDO').expect(400);
    await send('patch', `/orders/${id}/cancel`, { reason }).expect(400);
  });

  it('no permite saltear estados y explica por qué', async () => {
    const id = await createOrder();

    const { body } = await setStatus(id, 'LISTO').expect(400);
    expect(body.message).toBe('La orden no puede pasar de RECIBIDO a LISTO.');
    await send('patch', `/orders/${id}/deliver`).expect(400);
    expect(await statusOf(id)).toBe('RECIBIDO');
  });

  it('no permite cancelar ni entregar desde el cambio de estado general', async () => {
    const id = await createOrder();
    await advance(id, 'DIAGNOSTICANDO');
    const before = await stock();
    await send('post', `/orders/${id}/parts`, { partId, quantity: 2 }).expect(
      201,
    );

    const { body } = await setStatus(id, 'CANCELADO').expect(400);
    expect(body.message).toContain('operación de cancelación');
    await setStatus(id, 'ENTREGADO').expect(400);

    await send('patch', `/orders/${id}/cancel`, { reason }).expect(200);
    expect(await stock()).toBe(before);
    await setStatus(id, 'REPARANDO').expect(400);
  });

  it('no acepta repuestos antes del diagnóstico ni en órdenes canceladas', async () => {
    const id = await createOrder();
    const before = await stock();
    const add = () =>
      send('post', `/orders/${id}/parts?lang=es`, { partId, quantity: 1 });

    const { body } = await add().expect(400);
    expect(body.message).toContain('RECIBIDO');
    await send('patch', `/orders/${id}/cancel`, { reason }).expect(200);
    await add().expect(400);
    expect(await stock()).toBe(before);
  });

  it('un técnico ve las órdenes de otros, pero no las modifica', async () => {
    const id = await createOrder();
    await advance(id, 'DIAGNOSTICANDO');

    await send('get', `/orders/${id}/history`, {}, 'other').expect(200);
    await setStatus(id, 'PRESUPUESTADO', 'other').expect(403);
    await send('patch', `/orders/${id}/cancel`, { reason }, 'other').expect(
      403,
    );
    await send('patch', `/orders/${id}/deliver`, {}, 'other').expect(403);
    await send(
      'post',
      `/orders/${id}/parts`,
      { partId, quantity: 1 },
      'other',
    ).expect(403);
    expect(await statusOf(id)).toBe('DIAGNOSTICANDO');

    await setStatus(id, 'PRESUPUESTADO', 'admin').expect(200);
  });

  describe('diagnóstico y datos del equipo', () => {
    const edit = (id: string, body: object, user = 'owner') =>
      send('patch', `/orders/${id}`, { notes: 'prueba', ...body }, user);

    it('guarda los datos y los deja en el historial, sin tocar el estado', async () => {
      const id = await createOrder();
      const details = {
        equipmentType: 'Laptop',
        brand: 'HP',
        model: 'G5',
        serialNumber: 'SN-1',
        aestheticCondition: 'Rayada',
        technicalDiagnosis: 'Fuente quemada',
        laborCost: 150,
      };
      const { body } = await edit(id, details).expect(200);

      expect(body).toMatchObject({
        ...details,
        status: 'RECIBIDO',
        totalAmount: 150,
      });
      const history = await send('get', `/orders/${id}/history`).expect(200);
      expect(history.body[0]).toMatchObject({
        previousStatus: 'RECIBIDO',
        newStatus: 'RECIBIDO',
        technicalDiagnosis: 'Fuente quemada',
        notes: 'prueba',
      });
    });

    it.each([
      ['status', 'DIAGNOSTICANDO'],
      ['totalAmount', 1],
      ['reportedFailure', 'otra'],
      ['laborCost', null],
      ['brand', null],
      ['equipmentType', ' '],
      ['notes', 'no'],
    ])('rechaza %s = %p y no guarda nada', async (field, value) => {
      const id = await createOrder();
      const { body } = await edit(id, {
        technicalDiagnosis: 'x',
        [field]: value,
      }).expect(400);

      expect(body.details[0].field).toBe(field);
      const order = (await send('get', `/orders/${id}`).expect(200)).body;
      expect(order).toMatchObject({
        status: 'RECIBIDO',
        technicalDiagnosis: null,
        totalAmount: 100,
      });
    });

    it('lo que no se envía no cambia, y null borra', async () => {
      const id = await createOrder();
      await edit(id, { serialNumber: 'SN-1', technicalDiagnosis: 'x' });
      const { body } = await edit(id, { serialNumber: null }).expect(200);

      expect(body).toMatchObject({
        serialNumber: null,
        technicalDiagnosis: 'x',
        laborCost: 100,
      });
    });

    it('solo edita el técnico asignado o un administrador', async () => {
      const id = await createOrder();
      await edit(id, {}, 'other').expect(403);
      await edit(id, {}, 'admin').expect(200);
    });

    it('una orden cancelada no se edita', async () => {
      const id = await createOrder();
      await send('patch', `/orders/${id}/cancel`, { reason }).expect(200);
      const { body } = await edit(id, { technicalDiagnosis: 'x' }).expect(400);
      expect(body.code).toBe('CANNOT_UPDATE_CANCELLED_ORDER');
    });
  });

  it('el cambio de estado no acepta otros datos ni repetir el actual', async () => {
    const id = await createOrder();
    await send('patch', `/orders/${id}/status`, {
      status: 'DIAGNOSTICANDO',
      notes: 'prueba',
      laborCost: 1,
    }).expect(400);
    await send('patch', `/orders/${id}/status`, { notes: 'prueba' }).expect(
      400,
    );
    await setStatus(id, 'RECIBIDO').expect(400);
    expect(await statusOf(id)).toBe('RECIBIDO');
  });
});
