import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';

describe('Base técnica (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const email = `e2e-${Date.now()}@example.com`;
  const password = 'secreto1';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    dataSource = app.get(DataSource);
    await dataSource.query(
      'INSERT INTO users (email, password_hash, full_name) VALUES ($1, $2, $3)',
      [email, await bcrypt.hash(password, 4), 'Técnico de prueba'],
    );
  }, 30_000);

  afterAll(async () => {
    await dataSource?.query('DELETE FROM users WHERE email = $1', [email]);
    await app?.close();
  });

  const login = () =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password });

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

  it('la base rechaza stock negativo y DNI repetido', async () => {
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

  it('exige un token en las rutas protegidas', async () => {
    await request(app.getHttpServer()).get('/orders').expect(401);
  });

  it('permite ingresar y usar el token', async () => {
    const { body } = await login().expect(200);

    await request(app.getHttpServer())
      .get('/orders')
      .set('Authorization', `Bearer ${body.access_token}`)
      .expect(200);
  });

  it('traduce los errores de dominio', async () => {
    const { body } = await login();
    const { body: error } = await request(app.getHttpServer())
      .post('/inventory?lang=es')
      .set('Authorization', `Bearer ${body.access_token}`)
      .send({
        sku: 'E2E',
        nameKey: 'x',
        category: 'x',
        stock: -1,
        unitPrice: 1,
      })
      .expect(400);

    expect(error.message).toBe(
      'El stock de inventario no puede ser menor a cero.',
    );
  });
});
