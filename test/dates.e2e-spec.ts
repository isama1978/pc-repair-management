import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { OrderModifyDateWithTimeZone1767500000000 } from '../src/database/migrations/1767500000000-OrderModifyDateWithTimeZone';
import { useOwnDatabase } from './own-database';

// global-setup.ts fija la hora de Argentina para el proceso.
describe('Fechas fuera de UTC (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let database: Awaited<ReturnType<typeof useOwnDatabase>>;
  let token: string;
  let clientId: string;

  const send = (method: 'get' | 'post' | 'patch', url: string, body = {}) =>
    request(app.getHttpServer())
      [method](url)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  const expectNow = (date: string) =>
    expect(Math.abs(Date.now() - Date.parse(date))).toBeLessThan(60_000);

  beforeAll(async () => {
    database = await useOwnDatabase('dates');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    dataSource = app.get(DataSource);

    const [user] = await dataSource.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Ana Admin', 'ana@test.dev', 'x', 'ADMIN') RETURNING id`,
    );
    token = app.get(JwtService).sign({ sub: user.id });
    const [client] = await dataSource.query(
      `INSERT INTO clients (full_name, phone, dni)
       VALUES ('Clara Cliente', '1', '1') RETURNING id`,
    );
    clientId = client.id;
  }, 30_000);

  afterAll(async () => {
    await app?.close();
    await database?.close();
  });

  it('los tests corren en una zona distinta de UTC', () => {
    expect(new Date().getTimezoneOffset()).toBe(180);
  });

  it('updatedAt es la hora real al crear y al modificar una orden', async () => {
    const created = await send('post', '/orders', {
      clientId,
      equipmentType: 'PC',
      brand: 'Dell',
      reportedFailure: 'No enciende',
      laborCost: 100,
    }).expect(201);
    expectNow(created.body.createdAt);
    expectNow(created.body.updatedAt);

    const url = `/orders/${created.body.id}`;
    await send('patch', url, { laborCost: 80, notes: 'descuento' }).expect(200);
    const { body } = await send('get', url).expect(200);
    expectNow(body.updatedAt);
    expect(Date.parse(body.updatedAt)).toBeGreaterThan(
      Date.parse(created.body.updatedAt),
    );
  });

  it('todas las fechas de la base guardan la zona horaria', async () => {
    const columns = await dataSource.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = 'public'
         AND data_type = 'timestamp without time zone'`,
    );
    expect(columns).toEqual([]);
  });

  it('la migración conserva el instante, sea cual sea la zona de la sesión', async () => {
    const migration = new OrderModifyDateWithTimeZone1767500000000();
    const runner = dataSource.createQueryRunner();
    const read = async (): Promise<string> => {
      const [row] = await runner.query(
        `SELECT modify_date::text AS value FROM repair_orders WHERE brand = 'Vieja'`,
      );
      return row.value;
    };
    await runner.startTransaction();
    try {
      await runner.query(
        `SET LOCAL TIME ZONE 'America/Argentina/Buenos_Aires'`,
      );
      await migration.down(runner);
      await runner.query(
        `INSERT INTO repair_orders
           (client_id, equipment_type, brand, reported_failure, modify_date)
         VALUES ($1, 'PC', 'Vieja', 'x', '2026-03-26 22:32:04.299893')`,
        [clientId],
      );
      await migration.up(runner);
      expect(await read()).toBe('2026-03-26 19:32:04.299893-03');
      await migration.down(runner);
      expect(await read()).toBe('2026-03-26 22:32:04.299893');
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  });
});
