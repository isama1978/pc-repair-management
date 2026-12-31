import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('Clientes e inventario (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let token: string;
  let userId: string;
  let clientId: string;
  let sequence = 0;
  const run = `CI-${Date.now()}`;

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
    body?: object,
  ) =>
    request(app.getHttpServer())
      [method](url)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  const get = async (url: string, query: object = {}) =>
    (await send('get', url).query(query).expect(200)).body;

  const createItem = async (extra: object = {}) => {
    const { body } = await send('post', '/inventory', {
      sku: `${run}-${++sequence}`,
      nameKey: 'RAM',
      category: 'RAM',
      stock: 10,
      unitPrice: 50,
      ...extra,
    }).expect(201);
    return body;
  };

  const createClient = (extra: object = {}) =>
    send('post', '/clients', {
      fullname: 'Ana Prueba',
      phone: '123',
      dni: `${run}-${++sequence}`,
      ...extra,
    });

  // Orden en diagnóstico, lista para recibir repuestos.
  const createOrder = async () => {
    const { body } = await send('post', '/orders', {
      clientId,
      equipmentType: 'PC',
      brand: 'Dell',
      reportedFailure: 'No enciende',
    }).expect(201);
    await send('patch', `/orders/${body.id}/status`, {
      status: 'DIAGNOSTICANDO',
      notes: 'prueba',
    }).expect(200);
    return body.id as string;
  };

  const addPart = async (orderId: string, partId: string, quantity: number) => {
    const { body } = await send('post', `/orders/${orderId}/parts`, {
      partId,
      quantity,
    }).expect(201);
    return body.parts[0].id as string;
  };

  const movements = async (query: object) =>
    (await get('/inventory/movements', query)).items.map((m: any) => [
      m.type,
      m.quantity,
      m.stockAfter,
      m.reason,
    ]);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0);
    dataSource = app.get(DataSource);

    userId = await insert(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, 'x', 'Ada Admin', 'ADMIN')`,
      [`${run}@example.com`],
    );
    token = await app
      .get(JwtService, { strict: false })
      .signAsync({ sub: userId });
    clientId = (await createClient().expect(201)).body.id;
  }, 30_000);

  afterAll(async () => {
    await dataSource?.query('DELETE FROM repair_orders WHERE client_id = $1', [
      clientId,
    ]);
    await dataSource?.query(
      'DELETE FROM stock_movements WHERE part_id IN (SELECT id FROM inventory WHERE sku LIKE $1)',
      [`${run}%`],
    );
    for (const [table, column] of [
      ['inventory', 'sku'],
      ['clients', 'dni'],
      ['users', 'email'],
    ]) {
      await dataSource?.query(`DELETE FROM ${table} WHERE ${column} LIKE $1`, [
        `${run}%`,
      ]);
    }
    await app?.close();
  });

  describe('clientes', () => {
    it('el email y la dirección son opcionales', async () => {
      const { body } = await createClient().expect(201);
      expect(body).toMatchObject({ email: null, address: null, notes: null });
    });

    it('rechaza un email inválido al crear y al editar', async () => {
      const created = await createClient({ email: 'ana@' }).expect(400);
      expect(created.body.details[0].field).toBe('email');
      await send('patch', `/clients/${clientId}`, { email: 'ana' }).expect(400);
    });

    it('se editan solo los campos enviados', async () => {
      const { body: client } = await createClient({
        email: 'ana@example.com',
      }).expect(201);

      const { body } = await send('patch', `/clients/${client.id}`, {
        phone: ' 456 ',
        email: null,
      }).expect(200);

      expect(body).toEqual({ ...client, phone: '456', email: null });
      expect(await get(`/clients/${client.id}`)).toEqual(body);
    });

    it('los datos obligatorios no se pueden vaciar', async () => {
      for (const fullname of ['', '  ', null]) {
        await send('patch', `/clients/${clientId}`, { fullname }).expect(400);
      }
    });

    describe('búsqueda', () => {
      beforeAll(async () => {
        for (const name of ['María GÓMEZ', 'maria lopez', '100%_real']) {
          await createClient({ fullname: `${run} ${name}` }).expect(201);
        }
      });

      it.each([
        ['mARÍA gómez', ['María GÓMEZ']],
        ['MARIA', ['maria lopez']],
        ['100%_', ['100%_real']],
        ['1%r', []],
      ])('%s encuentra %j', async (text, expected) => {
        const { items, total } = await get('/clients', {
          name: `${run} ${text}`,
        });
        expect(items.map((c: any) => c.fullname)).toEqual(
          expected.map((name) => `${run} ${name}`),
        );
        expect(total).toBe(expected.length);
      });

      it('busca por DNI exacto', async () => {
        const { body } = await createClient().expect(201);
        expect(await get('/clients', { dni: body.dni })).toEqual({
          items: [body],
          total: 1,
          page: 1,
          limit: 20,
        });
      });

      it('pagina los resultados', async () => {
        const pages = await Promise.all(
          [1, 2].map((page) => get('/clients', { name: run, page, limit: 2 })),
        );
        expect(pages.map((p) => [p.items.length, p.total])).toEqual([
          [2, 3],
          [1, 3],
        ]);
        const ids = pages.flatMap((p) => p.items.map((c: any) => c.id));
        expect(new Set(ids).size).toBe(3);
      });
    });
  });

  describe('catálogo', () => {
    it('editar no permite cambiar el stock', async () => {
      const { id } = await createItem();
      const { body } = await send('patch', `/inventory/${id}`, {
        stock: 99,
      }).expect(400);
      expect(body.details[0].field).toBe('stock');
      expect((await get(`/inventory/${id}`)).stock).toBe(10);
    });

    it('un repuesto retirado no se ofrece ni se usa, y se puede reactivar', async () => {
      const item = await createItem({ stock: 1 });
      const orderId = await createOrder();
      const url = `/inventory/${item.id}`;
      const use = () =>
        send('post', `/orders/${orderId}/parts`, {
          partId: item.id,
          quantity: 1,
        });
      const list = async (query: object = {}) =>
        (await get('/inventory', { search: item.sku, ...query })).total;

      const retired = await send('patch', `${url}/deactivate`).expect(200);
      expect(retired.body.isActive).toBe(false);
      expect((await use().expect(400)).body.code).toBe('ITEM_INACTIVE');
      await send('patch', `${url}/increase`, {
        quantity: 1,
        reason: 'compra',
      }).expect(400);
      expect(await list()).toBe(0);
      expect(await list({ lowStock: true })).toBe(0);
      expect(await list({ includeInactive: true })).toBe(1);

      await send('patch', `${url}/activate`).expect(200);
      expect(await list()).toBe(1);
      await use().expect(201);
    });

    it('retirarlo no afecta a las órdenes que ya lo usan', async () => {
      const item = await createItem();
      const orderId = await createOrder();
      const orderPartId = await addPart(orderId, item.id, 2);
      await send('patch', `/inventory/${item.id}/deactivate`).expect(200);

      expect((await get(`/orders/${orderId}`)).parts[0].partName).toBe('RAM');
      await send('delete', `/orders/${orderId}/parts/${orderPartId}`).expect(
        200,
      );
      expect((await get(`/inventory/${item.id}`)).stock).toBe(10);
    });

    it('busca por SKU o nombre sin distinguir mayúsculas, y pagina', async () => {
      const name = `${run} Placa de Video`;
      const a = await createItem({ nameKey: name });
      const b = await createItem({ nameKey: name });

      const byName = await get('/inventory', { search: name.toLowerCase() });
      expect(byName.items.map((i: any) => i.id)).toEqual([a.id, b.id]);
      const bySku = await get('/inventory', { search: a.sku.toLowerCase() });
      expect(bySku.items.map((i: any) => i.id)).toContain(a.id);
      const second = await get('/inventory', {
        search: name,
        page: 2,
        limit: 1,
      });
      expect(second).toMatchObject({ items: [{ id: b.id }], total: 2 });
    });

    it.each([{ lowStock: 'quizás' }, { limit: 101 }, { nombre: 'x' }])(
      'rechaza el filtro %j',
      async (query) => {
        await send('get', '/inventory').query(query).expect(400);
      },
    );
  });

  describe('movimientos de stock', () => {
    it('registran quién, cuándo, cuánto y por qué', async () => {
      const { id } = await createItem({ stock: 5 });
      await send('patch', `/inventory/${id}/increase`, {
        quantity: 3,
        reason: ' Compra a proveedor ',
      }).expect(200);
      await send('patch', `/inventory/${id}/decrease`, {
        quantity: 2,
        reason: 'Rotura',
      }).expect(200);

      expect(await movements({ partId: id })).toEqual([
        ['EGRESO', 2, 6, 'Rotura'],
        ['INGRESO', 3, 8, 'Compra a proveedor'],
        ['STOCK_INICIAL', 5, 5, null],
      ]);
      const { items } = await get('/inventory/movements', { partId: id });
      expect(items[0]).toEqual({
        id: expect.any(String),
        partId: id,
        type: 'EGRESO',
        quantity: 2,
        stockAfter: 6,
        reason: 'Rotura',
        user: { id: userId, fullName: 'Ada Admin' },
        orderId: null,
        createdAt: expect.any(String),
      });
    });

    it('un ajuste sin motivo o sin stock no cambia nada', async () => {
      const { id } = await createItem({ stock: 1 });
      const url = `/inventory/${id}/decrease`;
      await send('patch', url, { quantity: 1 }).expect(400);
      await send('patch', url, { quantity: 1, reason: '     ' }).expect(400);
      await send('patch', url, { quantity: 2, reason: 'Rotura' }).expect(400);

      expect((await get(`/inventory/${id}`)).stock).toBe(1);
      expect(await movements({ partId: id })).toHaveLength(1);
    });

    it('una orden cancelada conserva qué repuestos había usado', async () => {
      const item = await createItem();
      const orderId = await createOrder();
      await addPart(orderId, item.id, 3);
      await send('patch', `/orders/${orderId}/cancel`, {
        reason: 'Presupuesto rechazado',
      }).expect(200);

      expect(await movements({ orderId })).toEqual([
        ['DEVOLUCION_DE_ORDEN', 3, 10, 'Presupuesto rechazado'],
        ['USO_EN_ORDEN', 3, 7, null],
      ]);
    });

    it('agregar y quitar repuestos queda en el historial de la orden', async () => {
      const item = await createItem();
      const orderId = await createOrder();
      const orderPartId = await addPart(orderId, item.id, 2);
      await send('delete', `/orders/${orderId}/parts/${orderPartId}`).expect(
        200,
      );

      const history = await get(`/orders/${orderId}/history`);
      expect(
        history.slice(0, 2).map((h: any) => [h.notes, h.totalAmount]),
      ).toEqual([
        ['Repuesto quitado: RAM × 2', 0],
        ['Repuesto agregado: RAM × 2', 100],
      ]);
    });

    it('con cambios simultáneos, el saldo sigue el orden de los movimientos', async () => {
      const { id } = await createItem({ stock: 5 });
      await Promise.all(
        Array.from({ length: 15 }, (_, i) =>
          send('patch', `/inventory/${id}/${i % 3 ? 'increase' : 'decrease'}`, {
            quantity: 1,
            reason: 'recuento',
          }).expect(200),
        ),
      );

      const { items } = await get('/inventory/movements', {
        partId: id,
        limit: 100,
      });
      let stock = 0;
      for (const { type, quantity, stockAfter } of items.reverse()) {
        stock += type === 'EGRESO' ? -quantity : quantity;
        expect(stockAfter).toBe(stock);
      }
      expect(items).toHaveLength(16);
      expect((await get(`/inventory/${id}`)).stock).toBe(stock);
    });
  });
});
