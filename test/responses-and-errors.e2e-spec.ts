import { INestApplication, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { WorkOrderRepository } from './../src/modules/orders/domain/work-order.repository';

type Method = 'get' | 'post' | 'patch' | 'delete';

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

describe('Respuestas y errores (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let clientId: string;
  let userId: string;
  let partId: string;
  let token: string;
  const run = `RE-${Date.now()}`;

  const insert = async (sql: string, params: unknown[]): Promise<string> => {
    const rows: { id: string }[] = await dataSource.query(
      `${sql} RETURNING id`,
      params,
    );
    return rows[0].id;
  };

  const send = (method: Method, url: string, body: object = {}) =>
    request(app.getHttpServer())
      [method](url)
      .set('Authorization', `Bearer ${token}`)
      .set('Accept-Language', 'es')
      .send(body);

  const orderData = (extra: object = {}) => ({
    clientId,
    equipmentType: 'PC',
    brand: 'Dell',
    reportedFailure: 'No enciende',
    laborCost: 100,
    ...extra,
  });

  const clientData = (dni: string) => ({
    fullname: 'Ana Prueba',
    phone: '123',
    email: 'ana@example.com',
    address: 'Calle 1',
    dni,
  });

  const itemData = (sku: string) => ({
    sku,
    nameKey: 'RAM',
    category: 'RAM',
    stock: 5,
    unitPrice: 10.5,
  });

  const createOrder = async (extra: object = {}) => {
    const { body } = await send('post', '/orders', orderData(extra)).expect(
      201,
    );
    return body;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    dataSource = app.get(DataSource);

    userId = await insert(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, 'x', 'Tomás Técnico', 'ADMIN')`,
      [`${run}@example.com`],
    );
    token = await app
      .get(JwtService, { strict: false })
      .signAsync({ sub: userId });
    clientId = await insert(
      `INSERT INTO clients (full_name, dni) VALUES ('Clara Cliente', $1)`,
      [run],
    );
    partId = await insert(
      `INSERT INTO inventory (sku, name_key, stock, unit_price) VALUES ($1, 'RAM', 10, 0.1)`,
      [run],
    );
  }, 30_000);

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await dataSource?.query('DELETE FROM repair_orders WHERE client_id = $1', [
      clientId,
    ]);
    await dataSource?.query('DELETE FROM inventory WHERE sku LIKE $1', [
      `${run}%`,
    ]);
    await dataSource?.query('DELETE FROM clients WHERE dni LIKE $1', [
      `${run}%`,
    ]);
    await dataSource?.query('DELETE FROM users WHERE id = $1', [userId]);
    await app?.close();
  });

  describe('órdenes', () => {
    it('GET /orders/:id devuelve la orden completa', async () => {
      const { id } = await createOrder({ deliveryDate: '2030-03-15' });
      await send('patch', `/orders/${id}`, {
        status: 'DIAGNOSTICANDO',
        notes: 'prueba',
      }).expect(200);
      const added = await send('post', `/orders/${id}/parts`, {
        partId,
        quantity: 3,
      }).expect(201);

      const { body } = await send('get', `/orders/${id}`).expect(200);

      expect(body).toEqual({
        id,
        folio: expect.any(Number),
        status: 'DIAGNOSTICANDO',
        client: { id: clientId, fullName: 'Clara Cliente' },
        technician: { id: userId, fullName: 'Tomás Técnico' },
        equipmentType: 'PC',
        brand: 'Dell',
        model: null,
        serialNumber: null,
        aestheticCondition: null,
        reportedFailure: 'No enciende',
        technicalDiagnosis: null,
        laborCost: 100,
        totalAmount: 100.3,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        deliveryDate: '2030-03-15T00:00:00.000Z',
        parts: [
          {
            id: expect.any(String),
            partId,
            partName: 'RAM',
            quantity: 3,
            unitPrice: 0.1,
            subtotal: 0.3,
          },
        ],
      });
      // Las operaciones responden lo mismo que la consulta.
      expect(added.body).toEqual(body);
    });

    it('todos los listados devuelven los mismos campos', async () => {
      const serialNumber = `${run}-SN`;
      const { parts, ...order } = await createOrder({ serialNumber });
      expect(parts).toEqual([]);

      for (const url of [
        '/orders',
        '/orders/my-orders',
        `/orders/${run}/dni`,
        `/orders/${serialNumber}/serial-number`,
        '/orders/RECIBIDO/orders',
      ]) {
        const { body } = await send('get', url).expect(200);
        expect([url, body.find((o: any) => o.id === order.id)]).toEqual([
          url,
          order,
        ]);
      }
    });

    it('el número de serie devuelve todos los ingresos del equipo', async () => {
      const serialNumber = `${run}-REPETIDO`;
      const first = await createOrder({ serialNumber });
      const second = await createOrder({ serialNumber });

      const { body } = await send(
        'get',
        `/orders/${serialNumber}/serial-number`,
      ).expect(200);

      expect(body.map((o: any) => o.folio)).toEqual([
        second.folio,
        first.folio,
      ]);
    });

    it('una orden sin técnico, cliente completo ni importes no rompe el formato', async () => {
      const id = await insert(
        `INSERT INTO repair_orders (client_id, equipment_type, brand, reported_failure, labor_cost, total_amount)
         VALUES ($1, 'PC', 'Dell', 'x', NULL, NULL)`,
        [clientId],
      );

      const { body } = await send('get', `/orders/${id}`).expect(200);

      expect(body).toMatchObject({
        technician: null,
        laborCost: 0,
        totalAmount: 0,
      });
    });

    it('el historial devuelve los importes como números', async () => {
      const { id } = await createOrder();
      await send('patch', `/orders/${id}`, {
        laborCost: 80.5,
        notes: 'descuento',
      }).expect(200);

      const { body } = await send('get', `/orders/${id}/history`).expect(200);

      expect(body[0]).toMatchObject({
        orderId: id,
        userId,
        newStatus: 'RECIBIDO',
        notes: 'descuento',
        laborCost: 80.5,
        totalAmount: 80.5,
      });
    });
  });

  it('inventario y clientes devuelven siempre el mismo formato', async () => {
    const sku = `${run}-A`;
    const created = await send('post', '/inventory', itemData(sku)).expect(201);
    expect(created.body).toEqual({
      id: expect.any(String),
      ...itemData(sku),
      minStockAlert: 2,
      isLowStock: false,
      updatedAt: expect.any(String),
    });
    const fields = Object.keys(created.body);
    const url = `/inventory/${created.body.id}`;
    for (const response of [
      await send('patch', url, { unitPrice: 20 }).expect(200),
      await send('patch', `${url}/increase`, { quantity: 1 }).expect(200),
      await send('patch', `${url}/decrease`, { quantity: 5 }).expect(200),
    ]) {
      expect(Object.keys(response.body)).toEqual(fields);
    }
    for (const list of ['/inventory', '/inventory/low-stock']) {
      const { body } = await send('get', list).expect(200);
      expect(body.find((item: any) => item.sku === sku)).toMatchObject({
        stock: 1,
        unitPrice: 20,
        isLowStock: true,
      });
    }

    const dni = `${run}-1`;
    const client = await send('post', '/clients', clientData(dni)).expect(201);
    expect(client.body).toEqual({
      id: expect.any(String),
      ...clientData(dni),
      notes: null,
    });
    const found = await send('get', `/clients/dni/${dni}`).expect(200);
    expect(found.body).toEqual(client.body);
    const edited = await send('patch', `/clients/id/${client.body.id}`, {
      dni,
      phone: '456',
    }).expect(200);
    expect(edited.body).toEqual({ ...client.body, phone: '456' });
  });

  it('una búsqueda de clientes sin resultados devuelve una lista vacía', async () => {
    const { body } = await send('get', `/clients/name/${run}-nadie`).expect(
      200,
    );
    expect(body).toEqual([]);
  });

  describe('errores', () => {
    const cases: [
      string,
      Method,
      string,
      object | undefined,
      number,
      string,
    ][] = [
      [
        'orden inexistente',
        'get',
        `/orders/${UNKNOWN_ID}`,
        undefined,
        404,
        'ORDER_NOT_FOUND',
      ],
      [
        'historial de una orden inexistente',
        'get',
        `/orders/${UNKNOWN_ID}/history`,
        undefined,
        404,
        'ORDER_NOT_FOUND',
      ],
      [
        'repuestos de una orden inexistente',
        'get',
        `/orders/${UNKNOWN_ID}/parts`,
        undefined,
        404,
        'ORDER_NOT_FOUND',
      ],
      [
        'repuesto inexistente',
        'patch',
        `/inventory/${UNKNOWN_ID}`,
        { stock: 1 },
        404,
        'ITEM_NOT_FOUND',
      ],
      [
        'ingreso de un repuesto inexistente',
        'patch',
        `/inventory/${UNKNOWN_ID}/increase`,
        { quantity: 1 },
        404,
        'ITEM_NOT_FOUND',
      ],
      [
        'egreso de un repuesto inexistente',
        'patch',
        `/inventory/${UNKNOWN_ID}/decrease`,
        { quantity: 1 },
        404,
        'ITEM_NOT_FOUND',
      ],
      [
        'DNI inexistente',
        'get',
        '/clients/dni/nadie',
        undefined,
        404,
        'CLIENT_NOT_FOUND',
      ],
      [
        'cliente inexistente',
        'patch',
        `/clients/id/${UNKNOWN_ID}`,
        { dni: '1' },
        404,
        'CLIENT_NOT_FOUND',
      ],
      [
        'id de orden inválido',
        'get',
        '/orders/123',
        undefined,
        400,
        'INVALID_ID',
      ],
      [
        'id inválido al editar',
        'patch',
        '/orders/123',
        { notes: 'prueba' },
        400,
        'INVALID_ID',
      ],
      [
        'id inválido en historial',
        'get',
        '/orders/123/history',
        undefined,
        400,
        'INVALID_ID',
      ],
      [
        'id de cliente inválido',
        'patch',
        '/clients/id/123',
        { dni: '1' },
        400,
        'INVALID_ID',
      ],
      [
        'estado inexistente',
        'get',
        '/orders/ROTO/orders',
        undefined,
        400,
        'INVALID_STATUS',
      ],
      [
        'ruta inexistente',
        'get',
        '/no-existe',
        undefined,
        404,
        'ROUTE_NOT_FOUND',
      ],
    ];

    it.each(cases)('%s', async (_, method, url, data, status, code) => {
      const { body } = await send(method, url, data).expect(status);

      expect(body).toEqual({
        statusCode: status,
        code,
        message: expect.stringMatching(/^[A-ZÁÉÍÓÚ].* .*\.$/),
        details: [],
        timestamp: expect.any(String),
      });
    });

    it('una orden para un cliente inexistente da 404', async () => {
      const { body } = await send(
        'post',
        '/orders',
        orderData({ clientId: UNKNOWN_ID }),
      ).expect(404);
      expect(body.code).toBe('CLIENT_NOT_FOUND');
    });

    it('un DNI o un SKU repetido da 409, incluso con altas simultáneas', async () => {
      for (const [url, data, code, value] of [
        ['/clients', clientData(`${run}-dup`), 'DNI_ALREADY_EXISTS', 'DNI'],
        ['/inventory', itemData(`${run}-dup`), 'SKU_ALREADY_EXISTS', 'SKU'],
      ] as const) {
        const responses = await Promise.all([
          send('post', url, data),
          send('post', url, data),
        ]);
        expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
        const { body } = responses.find((r) => r.status === 409)!;
        expect(body.code).toBe(code);
        expect(body.message).toContain(`${value} ${run}-dup`);
      }
    });

    it('un DNI o un SKU repetido al editar da 409', async () => {
      const client = await send(
        'post',
        '/clients',
        clientData(`${run}-edit`),
      ).expect(201);
      await send('patch', `/clients/id/${client.body.id}`, {
        dni: run,
      }).expect(409);

      const item = await send(
        'post',
        '/inventory',
        itemData(`${run}-edit`),
      ).expect(201);
      await send('patch', `/inventory/${item.body.id}`, { sku: run }).expect(
        409,
      );
    });

    it('la validación indica cada campo y lo traduce', async () => {
      const data = orderData({
        brand: 'x'.repeat(51),
        laborCost: 'cien',
        deliveryDate: '2026-02-31',
        inventado: 1,
      });
      const es = await send('post', '/orders', data).expect(400);
      expect(es.body.code).toBe('VALIDATION_ERROR');
      expect(es.body.details).toHaveLength(4);
      expect(es.body.details).toEqual(
        expect.arrayContaining([
          { field: 'brand', message: 'No puede tener más de 50 caracteres.' },
          {
            field: 'laborCost',
            message: 'Debe ser un número con hasta 2 decimales.',
          },
          {
            field: 'deliveryDate',
            message:
              'Debe ser una fecha válida en formato ISO 8601, por ejemplo 2026-03-15.',
          },
          { field: 'inventado', message: 'Este campo no se admite.' },
        ]),
      );

      const en = await send('post', '/orders', data)
        .set('Accept-Language', 'en')
        .expect(400);
      expect(en.body.details).toContainEqual({
        field: 'brand',
        message: 'Cannot be longer than 50 characters.',
      });
    });

    it('un estado inválido al editar informa los valores posibles', async () => {
      const { id } = await createOrder();
      const { body } = await send('patch', `/orders/${id}`, {
        status: 'ROTO',
        notes: 'prueba',
      }).expect(400);
      expect(body.details[0].message).toContain('RECIBIDO, DIAGNOSTICANDO');
    });

    it('un valor que no entra en la base da 400 sin detalles técnicos', async () => {
      jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      const { body } = await send(
        'post',
        '/orders',
        orderData({ laborCost: 1e15 }),
      ).expect(400);
      expect(body).toMatchObject({ code: 'INVALID_DATA', details: [] });
      expect(JSON.stringify(body)).not.toMatch(/numeric|overflow/);
    });

    it('un JSON mal formado da 400 en el idioma pedido', async () => {
      const { body } = await request(app.getHttpServer())
        .post('/auth/login')
        .set('Content-Type', 'application/json')
        .set('Accept-Language', 'es')
        .send('{"email":')
        .expect(400);
      expect(body).toMatchObject({
        code: 'BAD_REQUEST',
        message: 'El pedido no es válido.',
      });
    });

    it('un pedido demasiado grande da 413', async () => {
      const { body } = await send(
        'post',
        '/orders',
        orderData({ reportedFailure: 'x'.repeat(200_000) }),
      ).expect(413);
      expect(body.code).toBe('PAYLOAD_TOO_LARGE');
    });

    it('la falta de sesión y las credenciales inválidas tienen su código', async () => {
      const http = request(app.getHttpServer());
      const noSession = await http.get('/orders').expect(401);
      expect(noSession.body.code).toBe('UNAUTHORIZED');

      const badLogin = await http
        .post('/auth/login')
        .send({ email: 'nadie@example.com', password: 'secreto1' })
        .expect(401);
      expect(badLogin.body.code).toBe('INVALID_CREDENTIALS');
    });

    it('un error interno no expone detalles y queda en el log', async () => {
      const log = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      jest
        .spyOn(app.get(WorkOrderRepository, { strict: false }), 'findAll')
        .mockRejectedValueOnce(new Error('relation "secreta" no existe'));

      const { body } = await send('get', '/orders').expect(500);

      expect(body.code).toBe('INTERNAL_SERVER_ERROR');
      expect(JSON.stringify(body)).not.toContain('secreta');
      expect(log).toHaveBeenCalledWith(expect.stringContaining('secreta'));
    });
  });
});
