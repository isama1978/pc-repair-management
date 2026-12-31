import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';

describe('Alta, búsqueda y cierre de órdenes (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let clientId: string;
  let otherClientId: string;
  const run = `OS-${Date.now()}`;
  const users: Record<string, { id: string; token: string }> = {};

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
    body?: object,
    user = 'ana',
  ) =>
    request(app.getHttpServer())
      [method](url)
      .set('Authorization', `Bearer ${users[user].token}`)
      .send(body);

  const search = async (query: object, user = 'ana') => {
    const { body } = await request(app.getHttpServer())
      .get('/orders')
      .query(query)
      .set('Authorization', `Bearer ${users[user].token}`)
      .expect(200);
    return body;
  };

  const orderData = (extra: object = {}) => ({
    clientId,
    equipmentType: 'PC',
    brand: 'Dell',
    reportedFailure: 'No enciende',
    laborCost: 100,
    ...extra,
  });

  const createOrder = async (extra: object = {}) => {
    const { body } = await send('post', '/orders', orderData(extra)).expect(
      201,
    );
    return body;
  };

  const historyOf = async (id: string) =>
    (await send('get', `/orders/${id}/history`).expect(200)).body;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    dataSource = app.get(DataSource);

    const jwt = app.get(JwtService, { strict: false });
    for (const name of ['ana', 'beto']) {
      const id = await insert(
        `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, 'x', $2, 'TECH')`,
        [`${run}-${name}@example.com`, name],
      );
      users[name] = { id, token: await jwt.signAsync({ sub: id }) };
    }
    const newClient = (dni: string) =>
      insert(`INSERT INTO clients (full_name, dni) VALUES ('Prueba', $1)`, [
        dni,
      ]);
    clientId = await newClient(run);
    otherClientId = await newClient(`${run}-B`);
  }, 30_000);

  afterAll(async () => {
    const clients = [clientId, otherClientId];
    await dataSource?.query(
      'DELETE FROM repair_orders WHERE client_id = ANY($1)',
      [clients],
    );
    await dataSource?.query('DELETE FROM clients WHERE id = ANY($1)', [
      clients,
    ]);
    await dataSource?.query('DELETE FROM users WHERE email LIKE $1', [
      `${run}%`,
    ]);
    await app?.close();
  });

  describe('alta', () => {
    it('queda en el historial con la nota inicial', async () => {
      const { id } = await createOrder({ notes: 'Deja también el cargador' });

      expect(await historyOf(id)).toEqual([
        expect.objectContaining({
          userId: users.ana.id,
          previousStatus: null,
          newStatus: 'RECIBIDO',
          notes: 'Deja también el cargador',
          laborCost: 100,
          totalAmount: 100,
        }),
      ]);
    });

    it('sin nota también queda registrada', async () => {
      const { id } = await createOrder();
      expect((await historyOf(id))[0].notes).toBe('Orden registrada');
    });
  });

  describe('búsqueda', () => {
    // Cinco órdenes de febrero de 2020, una por día.
    const ids: string[] = [];

    beforeAll(async () => {
      for (const [day, status, user, client, serial] of [
        [1, 'RECIBIDO', 'ana', 'A', 'S1'],
        [2, 'REPARANDO', 'ana', 'A', 'S2'],
        [3, 'REPARANDO', 'beto', 'A', 'S1'],
        [4, 'LISTO', 'beto', 'B', 'S3'],
        [5, 'REPARANDO', 'ana', 'B', 'S4'],
      ] as const) {
        ids.push(
          await insert(
            `INSERT INTO repair_orders
               (client_id, technician_id, equipment_type, brand, reported_failure, status, serial_number, entry_date)
             VALUES ($1, $2, 'PC', 'Dell', 'x', $3, $4, $5)`,
            [
              client === 'A' ? clientId : otherClientId,
              users[user].id,
              status,
              `${run}-${serial}`,
              `2020-02-0${day}T15:00:00Z`,
            ],
          ),
        );
      }
    });

    const found = async (query: object, user = 'ana') => {
      const { items } = await search(
        { from: '2020-02-01', to: '2020-02-29', limit: 100, ...query },
        user,
      );
      return items
        .map((order: { id: string }) => ids.indexOf(order.id) + 1)
        .filter((day: number) => day > 0);
    };

    it.each([
      ['número de serie', () => ({ serialNumber: `${run}-S1` }), [3, 1]],
      ['DNI', () => ({ dni: `${run}-B` }), [5, 4]],
      ['técnico', () => ({ technicianId: users.beto.id }), [4, 3]],
      ['mis órdenes', () => ({ technicianId: 'me' }), [5, 2, 1]],
      ['estado', () => ({ status: 'REPARANDO' }), [5, 3, 2]],
      [
        'fechas, con ambos días incluidos',
        () => ({ from: '2020-02-02', to: '2020-02-04' }),
        [4, 3, 2],
      ],
      [
        'fecha con hora',
        () => ({ to: '2020-02-04T10:00:00-03:00' }),
        [3, 2, 1],
      ],
      ['orden ascendente', () => ({ sort: 'asc' }), [1, 2, 3, 4, 5]],
      [
        'varios filtros a la vez',
        () => ({ status: 'REPARANDO', dni: run, technicianId: 'me' }),
        [2],
      ],
      ['sin resultados', () => ({ dni: 'nadie' }), []],
    ])('filtra por %s', async (_, query, expected) => {
      expect(await found(query())).toEqual(expected);
    });

    it('"me" depende de quién consulta', async () => {
      expect(await found({ technicianId: 'me' }, 'beto')).toEqual([4, 3]);
    });

    it('pagina sin repetir ni saltear órdenes', async () => {
      const query = { from: '2020-02-01', to: '2020-02-29', dni: run };
      const pages = await Promise.all(
        [1, 2, 3].map((page) => search({ ...query, page, limit: 2 })),
      );

      expect(
        pages.map(({ total, page, limit }) => ({ total, page, limit })),
      ).toEqual([
        { total: 3, page: 1, limit: 2 },
        { total: 3, page: 2, limit: 2 },
        { total: 3, page: 3, limit: 2 },
      ]);
      expect(
        pages.map(({ items }) => items.map((o: any) => ids.indexOf(o.id) + 1)),
      ).toEqual([[3, 2], [1], []]);
    });

    it.each([
      [{ status: 'ROTO' }, 'status'],
      [{ technicianId: 'otro' }, 'technicianId'],
      [{ from: '2020-02-31' }, 'from'],
      [{ to: 'ayer' }, 'to'],
      [{ page: 0 }, 'page'],
      [{ limit: 101 }, 'limit'],
      [{ limit: 'todas' }, 'limit'],
      [{ sort: 'precio' }, 'sort'],
      [{ dni: '' }, 'dni'],
      [{ estado: 'LISTO' }, 'estado'],
    ])('rechaza %j y lo indica', async (query, field) => {
      // lang elige el idioma: no es un filtro, pero tiene que aceptarse.
      const { body } = await request(app.getHttpServer())
        .get('/orders')
        .query({ ...query, lang: 'es' })
        .set('Authorization', `Bearer ${users.ana.token}`)
        .expect(400);

      expect(body.code).toBe('VALIDATION_ERROR');
      expect(new Set(body.details.map((d: any) => d.field))).toEqual(
        new Set([field]),
      );
      for (const { message } of body.details) {
        expect(message).toMatch(/^(Debe|Es|Este) /);
      }
    });
  });

  describe('cierre', () => {
    it('la entrega guarda la fecha real y conserva la prevista', async () => {
      const { id } = await createOrder({ deliveryDate: '2030-03-15' });
      await dataSource.query(
        `UPDATE repair_orders SET status = 'LISTO' WHERE id = $1`,
        [id],
      );

      const before = Date.now();
      const { body } = await send('patch', `/orders/${id}/deliver`).expect(200);

      expect(body.status).toBe('ENTREGADO');
      expect(body.deliveryDate).toBe('2030-03-15T00:00:00.000Z');
      expect(Date.parse(body.deliveredAt)).toBeGreaterThanOrEqual(before);
    });

    it('la cancelación guarda el motivo en la orden y en el historial', async () => {
      const { id } = await createOrder();
      const reason = 'El cliente no aceptó el presupuesto';

      const { body } = await send('patch', `/orders/${id}/cancel`, {
        reason: `  ${reason} `,
      }).expect(200);

      expect(body).toMatchObject({
        status: 'CANCELADO',
        cancellationReason: reason,
        deliveredAt: null,
      });
      expect((await historyOf(id))[0]).toMatchObject({
        previousStatus: 'RECIBIDO',
        newStatus: 'CANCELADO',
        notes: reason,
      });
    });

    it.each([
      undefined,
      {},
      { reason: '' },
      { reason: '       ' },
      { reason: 5 },
    ])('no se cancela con %j', async (body) => {
      const { id } = await createOrder();

      const response = await send('patch', `/orders/${id}/cancel`, body).expect(
        400,
      );

      expect(response.body.details[0].field).toBe('reason');
      const order = await send('get', `/orders/${id}`).expect(200);
      expect(order.body.status).toBe('RECIBIDO');
    });

    it('la fecha real y el motivo no se pueden escribir a mano', async () => {
      const { id } = await createOrder();
      await send('patch', `/orders/${id}`, {
        notes: 'prueba',
        deliveredAt: '2020-01-01',
        cancellationReason: 'x',
      }).expect(400);
    });
  });
});
