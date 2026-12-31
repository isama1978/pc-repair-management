import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

type Method = 'get' | 'post' | 'patch';

describe('API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const run = Date.now();
  const password = 'secreto1';
  const emails = {
    ADMIN: `e2e-admin-${run}@example.com`,
    TECH: `e2e-tech-${run}@example.com`,
  };
  const tokens = { ADMIN: '', TECH: '' };

  const login = (email: string) =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password });

  const call = (method: Method, url: string, role: keyof typeof tokens) =>
    request(app.getHttpServer())
      [method](url)
      .set('Authorization', `Bearer ${tokens[role]}`);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    dataSource = app.get(DataSource);
    const hash = await bcrypt.hash(password, 4);
    for (const role of ['ADMIN', 'TECH'] as const) {
      await dataSource.query(
        'INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, $4)',
        [emails[role], hash, 'Usuario de prueba', role],
      );
      const { body } = await login(emails[role]).expect(200);
      tokens[role] = body.access_token;
    }
  }, 30_000);

  afterAll(async () => {
    await dataSource?.query('DELETE FROM users WHERE email = ANY($1)', [
      Object.values(emails),
    ]);
    await dataSource?.query(
      'DELETE FROM stock_movements WHERE part_id IN (SELECT id FROM inventory WHERE sku LIKE $1)',
      [`E2E-${run}%`],
    );
    await dataSource?.query('DELETE FROM inventory WHERE sku LIKE $1', [
      `E2E-${run}%`,
    ]);
    await app?.close();
  });

  describe('base de datos', () => {
    it('las migraciones crean el esquema completo', async () => {
      const rows: { table_name: string }[] = await dataSource.query(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`,
      );

      expect(rows.map((row) => row.table_name)).toEqual(
        expect.arrayContaining([
          'clients',
          'inventory',
          'order_history',
          'order_parts',
          'repair_orders',
          'users',
        ]),
      );
      expect(await dataSource.showMigrations()).toBe(false);
    });

    it('rechaza stock negativo y DNI repetido', async () => {
      await expect(
        dataSource.query(
          `INSERT INTO inventory (sku, name_key, stock) VALUES ('NEG', 'x', -1)`,
        ),
      ).rejects.toThrow('inventory_stock_check');
      await expect(
        dataSource.query(
          `INSERT INTO clients (full_name, dni) VALUES ('a', 'dup'), ('b', 'dup')`,
        ),
      ).rejects.toThrow('clients_dni_key');
    });
  });

  describe('acceso', () => {
    const id = '00000000-0000-4000-8000-000000000000';
    const inventoryWrites: [Method, string][] = [
      ['post', '/inventory'],
      ['patch', `/inventory/${id}`],
      ['patch', `/inventory/${id}/increase`],
      ['patch', `/inventory/${id}/decrease`],
      ['patch', `/inventory/${id}/deactivate`],
      ['patch', `/inventory/${id}/activate`],
    ];
    const reads: [Method, string][] = [
      ['get', '/inventory'],
      ['get', '/inventory?lowStock=true'],
      ['get', '/inventory/movements'],
      ['get', '/clients'],
      ['get', '/orders'],
    ];

    it.each([
      ...reads,
      ...inventoryWrites,
      ['post', '/clients'],
      ['post', '/orders'],
      ['patch', `/orders/${id}`],
      ['patch', `/orders/${id}/status`],
    ] as [Method, string][])(
      'sin sesión, %s %s da 401',
      async (method, url) => {
        await request(app.getHttpServer())[method](url).expect(401);
      },
    );

    it('un token inválido da 401', async () => {
      await request(app.getHttpServer())
        .get('/inventory')
        .set('Authorization', 'Bearer no-es-un-token')
        .expect(401);
    });

    it.each(reads)('un técnico puede usar %s %s', async (method, url) => {
      await call(method, url, 'TECH').expect(200);
    });

    it.each(inventoryWrites)(
      'un técnico no puede usar %s %s: da 403',
      async (method, url) => {
        await call(method, url, 'TECH').expect(403);
      },
    );

    it('un administrador puede crear, editar y ajustar repuestos', async () => {
      const sku = `E2E-${run}`;
      await call('post', '/inventory', 'ADMIN')
        .send({ sku, nameKey: 'RAM', category: 'RAM', stock: 5, unitPrice: 10 })
        .expect(201);
      const [item]: { id: string }[] = await dataSource.query(
        'SELECT id FROM inventory WHERE sku = $1',
        [sku],
      );

      await call('patch', `/inventory/${item.id}`, 'ADMIN')
        .send({ unitPrice: 20 })
        .expect(200);
      await call('patch', `/inventory/${item.id}/increase`, 'ADMIN')
        .send({ quantity: 3, reason: 'compra' })
        .expect(200);
      await call('patch', `/inventory/${item.id}/decrease`, 'ADMIN')
        .send({ quantity: 1, reason: 'rotura' })
        .expect(200);

      expect(
        await dataSource.query(
          'SELECT stock, unit_price FROM inventory WHERE id = $1',
          [item.id],
        ),
      ).toEqual([{ stock: 7, unit_price: '20.00' }]);
    });
  });

  describe('cambios sobre un usuario con sesión abierta', () => {
    const setUser = (changes: string) =>
      dataSource.query(`UPDATE users SET ${changes} WHERE email = $1`, [
        emails.TECH,
      ]);

    afterEach(() => setUser(`is_active = true, role = 'TECH'`));

    it('al desactivarlo pierde el acceso y no puede volver a ingresar', async () => {
      await call('get', '/inventory', 'TECH').expect(200);
      await setUser('is_active = false');

      await call('get', '/inventory', 'TECH').expect(401);
      const inactive = await login(emails.TECH).expect(401);
      const unknown = await login('nadie@example.com').expect(401);

      // La respuesta no debe revelar que la cuenta existe.
      expect(inactive.body.message).toBe(unknown.body.message);
    });

    it('un cambio de rol se aplica sin volver a ingresar', async () => {
      await call('post', '/inventory', 'TECH').send({}).expect(403);
      await setUser(`role = 'ADMIN'`);

      // Pasa el control de rol y falla recién en la validación de datos.
      await call('post', '/inventory', 'TECH').send({}).expect(400);
    });
  });

  it('traduce los errores de dominio', async () => {
    const { body } = await call('post', '/inventory?lang=es', 'ADMIN')
      .send({
        sku: `E2E-${run}-NEG`,
        nameKey: 'x',
        category: 'x',
        stock: -1,
        unitPrice: 1,
      })
      .expect(400);

    expect(body.message).toBe(
      'El stock de inventario no puede ser menor a cero.',
    );
  });
});
