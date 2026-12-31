import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { INVENTORY } from '../src/database/seed/inventory';
import { seedDatabase } from '../src/database/seed/seed-database';
import { useOwnDatabase } from './own-database';

// Cargar la demostración completa son cientos de consultas.
jest.setTimeout(30_000);

const METHODS = ['get', 'post', 'patch', 'delete'] as const;

describe('Datos de demostración y documentación (e2e)', () => {
  const password = 'clave-de-prueba';
  let database: Awaited<ReturnType<typeof useOwnDatabase>>;
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let docs: any;
  let token: string;

  const send = (method: 'get' | 'post' | 'patch', url: string, body?: object) =>
    request(app.getHttpServer())
      [method](url)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  const get = async (url: string) =>
    (await send('get', url).expect(200)).body as any;

  const counts = async () => {
    const [row] = await dataSource.query(`SELECT
      (SELECT count(*)::int FROM users) AS users,
      (SELECT count(*)::int FROM clients) AS clients,
      (SELECT count(*)::int FROM inventory) AS inventory,
      (SELECT count(*)::int FROM repair_orders) AS orders,
      (SELECT count(*)::int FROM order_history) AS history,
      (SELECT count(*)::int FROM stock_movements) AS movements,
      (SELECT sum(stock)::int FROM inventory) AS stock`);
    return row;
  };

  beforeAll(async () => {
    database = await useOwnDatabase('demo');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0);
    dataSource = app.get(DataSource);
  }, 30_000);

  afterAll(async () => {
    await app?.close();
    await database?.close();
  });

  describe('seed', () => {
    it('carga todo una sola vez, aunque se ejecute de nuevo', async () => {
      expect(await seedDatabase(app, password)).toEqual({
        users: 3,
        clients: 4,
        inventory: 54,
        orders: 9,
      });
      const before = await counts();

      expect(await seedDatabase(app, 'otra-clave')).toEqual({
        users: 0,
        clients: 0,
        inventory: 0,
        orders: 0,
      });
      expect(await counts()).toEqual(before);
    });

    it('las cuentas sirven para ingresar', async () => {
      const { body } = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'admin@taller.example', password })
        .expect(200);
      token = body.access_token;
      expect(body.user.role).toBe('ADMIN');
    });

    it('hay una orden en cada estado y los totales cierran', async () => {
      const { items } = await get('/orders');
      expect(new Set(items.map((order: any) => order.status)).size).toBe(9);

      for (const { id } of items) {
        const order = await get(`/orders/${id}`);
        const parts = order.parts.reduce((sum: number, part: any) => {
          return sum + part.subtotal;
        }, 0);
        expect(order.totalAmount).toBeCloseTo(order.laborCost + parts, 2);
        expect((await get(`/orders/${id}/history`))[0].newStatus).toBe(
          order.status,
        );
      }
    });

    it('el stock coincide con el inicial menos lo usado', async () => {
      const [{ used }] = await dataSource.query(
        'SELECT sum(quantity)::int AS used FROM order_parts',
      );
      const initial = INVENTORY.reduce((sum, item) => sum + item.stock, 0);
      expect(used).toBeGreaterThan(0);
      expect((await counts()).stock).toBe(initial - used);
    });

    it('si una orden falla, no queda a medias, y otra ejecución la completa', async () => {
      const serial = 'DEMO-ORDEN-2';
      await dataSource.query(
        'DELETE FROM repair_orders WHERE serial_number = $1',
        [serial],
      );
      await dataSource.query(
        `UPDATE inventory SET is_active = false WHERE sku = 'PART-RAM-1003'`,
      );
      const before = await counts();

      await expect(seedDatabase(app, password)).rejects.toThrow(
        'ITEM_INACTIVE',
      );
      expect(await counts()).toEqual(before);

      await dataSource.query('UPDATE inventory SET is_active = true');
      expect((await seedDatabase(app, password)).orders).toBe(1);
    });
  });

  describe('Swagger', () => {
    const operations = () =>
      Object.entries<any>(docs.paths).flatMap(([path, item]) =>
        METHODS.filter((method) => item[method]).map((method) => ({
          name: `${method} ${path}`,
          operation: item[method],
        })),
      );

    const resolve = (schema: any): any =>
      schema?.$ref
        ? docs.components.schemas[schema.$ref.split('/').pop()]
        : schema;

    /** Comprueba que una respuesta real tenga los campos y tipos documentados. */
    const check = (value: any, documented: any, path: string): void => {
      const schema = resolve(
        documented.allOf ? documented.allOf[0] : documented,
      );
      if (value === null) {
        expect([path, documented.nullable]).toEqual([path, true]);
        return;
      }
      if (schema.type === 'array') {
        expect([path, Array.isArray(value)]).toEqual([path, true]);
        value.forEach((item: any) => check(item, schema.items, `${path}[]`));
        return;
      }
      if (schema.type === 'object') {
        expect([path, Object.keys(value).sort()]).toEqual([
          path,
          Object.keys(schema.properties).sort(),
        ]);
        for (const [key, property] of Object.entries(schema.properties)) {
          check(value[key], property, `${path}.${key}`);
        }
        return;
      }
      const type = schema.type === 'integer' ? 'number' : schema.type;
      expect([path, typeof value]).toEqual([path, type]);
      if (schema.enum) expect(schema.enum).toContain(value);
    };

    const checkResponse = async (path: string, url: string) => {
      const { content } = docs.paths[path].get.responses[200];
      check(await get(url), content['application/json'].schema, path);
    };

    /** Cuerpo de ejemplo que muestra la documentación. */
    const exampleBody = (path: string): any => {
      const { content } = docs.paths[path].post.requestBody;
      const { properties } = resolve(content['application/json'].schema);
      return Object.fromEntries(
        Object.entries<any>(properties)
          .filter(([, property]) => property.example !== undefined)
          .map(([key, property]) => [key, property.example]),
      );
    };

    beforeAll(async () => {
      // Se consulta sin sesión: la documentación es pública.
      const { body } = await request(app.getHttpServer())
        .get('/docs/json')
        .expect(200);
      docs = body;
    });

    it('la página se puede abrir', async () => {
      const { text } = await request(app.getHttpServer())
        .get('/docs')
        .expect(200);
      expect(text).toContain('swagger-ui');
    });

    it('cada ruta tiene resumen, respuesta, errores y sesión', () => {
      expect(operations()).toHaveLength(33);
      for (const { name, operation } of operations()) {
        const isHealth = name.startsWith('get /health');
        const isPublic = isHealth || name === 'post /auth/login';
        const statuses = Object.keys(operation.responses);
        const success = Object.entries<any>(operation.responses).find(
          ([status]) => status.startsWith('2'),
        );

        expect([name, !!operation.summary]).toEqual([name, true]);
        expect([name, !!success?.[1].content]).toEqual([name, true]);
        expect([name, statuses]).toEqual([
          name,
          expect.arrayContaining(isHealth ? ['200'] : ['400', '401']),
        ]);
        expect([name, operation.security]).toEqual([
          name,
          isPublic ? [] : undefined,
        ]);
      }
      expect(docs.security).toEqual([{ bearer: [] }]);
    });

    it('documenta los límites y opciones de los campos', () => {
      const { CreateOrderDto, UpdateUserDto, ChangeStatusDto } =
        docs.components.schemas;
      expect(CreateOrderDto.required.sort()).toEqual([
        'brand',
        'clientId',
        'equipmentType',
        'reportedFailure',
      ]);
      expect(CreateOrderDto.properties.brand.maxLength).toBe(50);
      expect(CreateOrderDto.properties.deliveryDate.type).toBe('string');
      expect(ChangeStatusDto.properties.status.enum).toHaveLength(9);
      expect(UpdateUserDto.required).toBeUndefined();
      expect(UpdateUserDto.properties.password.minLength).toBe(6);
    });

    it('las respuestas reales coinciden con las documentadas', async () => {
      const lists = ['/orders', '/clients', '/inventory', '/users'];
      for (const path of lists) {
        await checkResponse(path, path);
        const { items } = await get(path);
        for (const { id } of items) {
          await checkResponse(`${path}/{id}`, `${path}/${id}`);
        }
      }
      await checkResponse('/inventory/movements', '/inventory/movements');
      for (const { id } of (await get('/orders')).items) {
        for (const sub of ['history', 'parts']) {
          await checkResponse(`/orders/{id}/${sub}`, `/orders/${id}/${sub}`);
        }
      }
    });

    it('los ejemplos para crear funcionan tal como están', async () => {
      const { body: client } = await send(
        'post',
        '/clients',
        exampleBody('/clients'),
      ).expect(201);
      await send('post', '/inventory', exampleBody('/inventory')).expect(201);
      await send('post', '/users', exampleBody('/users')).expect(201);
      await send('post', '/orders', {
        ...exampleBody('/orders'),
        clientId: client.id,
      }).expect(201);
    });
  });
});
