import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';

describe('Usuarios e inicio de sesión (e2e)', () => {
  // Base propia: la regla del último administrador depende de todos los usuarios,
  // y los demás archivos de tests crean los suyos al mismo tiempo.
  const sharedDatabase = process.env.DB_DATABASE!;
  const ownDatabase = `users_e2e_${Date.now()}`;
  const password = 'secreto1';

  let maintenance: DataSource;
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let adminId: string;
  let token: string;
  let sequence = 0;

  const login = (email: string, pass = password) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: pass });

  const send = (
    method: 'get' | 'post' | 'patch',
    url: string,
    body?: object,
    auth = token,
  ) =>
    request(app.getHttpServer())
      [method](url)
      .set('Authorization', `Bearer ${auth}`)
      .send(body);

  const createUser = async (extra: object = {}) =>
    (
      await send('post', '/users', {
        email: `usuario-${++sequence}@example.com`,
        fullName: 'Usuario',
        role: 'TECH',
        password,
        ...extra,
      }).expect(201)
    ).body;

  beforeAll(async () => {
    maintenance = await new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: sharedDatabase,
    }).initialize();
    await maintenance.query(`CREATE DATABASE ${ownDatabase}`);
    process.env.DB_DATABASE = ownDatabase;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0);
    dataSource = app.get(DataSource);

    const rows: { id: string }[] = await dataSource.query(
      `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ('Ada@Example.com', $1, 'Ada', 'ADMIN') RETURNING id`,
      [await bcrypt.hash(password, 4)],
    );
    adminId = rows[0].id;
    token = (await login('ada@example.com').expect(200)).body.access_token;
  }, 30_000);

  afterAll(async () => {
    await app?.close();
    process.env.DB_DATABASE = sharedDatabase;
    await maintenance?.query(`DROP DATABASE IF EXISTS ${ownDatabase}`);
    await maintenance?.destroy();
  });

  it('usa su propia base', async () => {
    const [{ name }] = await dataSource.query(
      'SELECT current_database() AS name',
    );
    expect(name).toBe(ownDatabase);
  });

  describe('gestión', () => {
    it('un usuario creado puede ingresar, y nunca se devuelve el hash', async () => {
      const created = await createUser({ email: 'Teo@Example.com ' });
      const session = await login('TEO@example.com').expect(200);
      const detail = await send('get', `/users/${created.id}`).expect(200);
      const list = await send('get', '/users').expect(200);

      const fields = [
        'createdAt',
        'email',
        'fullName',
        'id',
        'isActive',
        'role',
      ];
      expect(created.email).toBe('teo@example.com');
      expect(Object.keys(created).sort()).toEqual(fields);
      expect(session.body.user).toEqual(created);
      expect(detail.body).toEqual(created);
      for (const item of list.body.items) {
        expect(Object.keys(item).sort()).toEqual(fields);
      }
    });

    it('un técnico no accede a ninguna ruta de usuarios', async () => {
      const tech = await createUser();
      const { body } = await login(tech.email).expect(200);
      const as = (method: 'get' | 'post' | 'patch', url: string) =>
        send(method, url, {}, body.access_token).expect(403);

      await as('get', '/users');
      await as('post', '/users');
      await as('get', `/users/${tech.id}`);
      await as('patch', `/users/${tech.id}`);
      await as('patch', `/users/${adminId}/deactivate`);
      await as('patch', `/users/${tech.id}/activate`);
      await request(app.getHttpServer()).get('/users').expect(401);
    });

    it('rechaza datos inválidos', async () => {
      const valid = {
        email: 'x@example.com',
        fullName: 'X',
        role: 'TECH',
        password,
      };
      const cases: [object, string][] = [
        [{ email: 'x' }, 'email'],
        [{ fullName: ' ' }, 'fullName'],
        [{ role: 'JEFE' }, 'role'],
        [{ password: '12345' }, 'password'],
        [{ isActive: false }, 'isActive'],
      ];
      for (const [change, field] of cases) {
        const { body } = await send('post', '/users', {
          ...valid,
          ...change,
        }).expect(400);
        expect(body.code).toBe('VALIDATION_ERROR');
        expect(body.details[0].field).toBe(field);
      }

      const long = await send('post', '/users', {
        ...valid,
        password: 'a'.repeat(73),
      }).expect(400);
      expect(long.body.code).toBe('PASSWORD_TOO_LONG');
    });

    it('el email es único sin importar mayúsculas, al crear y al editar', async () => {
      const [one, two] = [await createUser(), await createUser()];

      const create = await send('post', '/users', {
        email: 'ADA@example.com',
        fullName: 'Otra',
        role: 'TECH',
        password,
      }).expect(409);
      expect(create.body.code).toBe('EMAIL_ALREADY_EXISTS');
      await send('patch', `/users/${two.id}`, { email: one.email }).expect(409);
      // Reenviar el propio email no es un conflicto.
      await send('patch', `/users/${two.id}`, { email: two.email }).expect(200);
    });

    it('dos altas simultáneas con el mismo email crean un solo usuario', async () => {
      const body = {
        email: 'doble@example.com',
        fullName: 'Doble',
        role: 'TECH',
        password,
      };
      const responses = await Promise.all([
        send('post', '/users', body),
        send('post', '/users', body),
      ]);

      expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    });

    it('edita solo lo enviado y rechaza null', async () => {
      const { id, email } = await createUser();

      const { body } = await send('patch', `/users/${id}`, {
        fullName: 'Nuevo nombre',
      }).expect(200);
      expect(body).toMatchObject({ email, fullName: 'Nuevo nombre' });
      await login(email).expect(200);

      for (const field of ['email', 'fullName', 'role', 'password']) {
        await send('patch', `/users/${id}`, { [field]: null }).expect(400);
      }
    });

    it('al cambiar la contraseña solo sirve la nueva', async () => {
      const { id, email } = await createUser();
      await send('patch', `/users/${id}`, { password: 'nueva-clave' }).expect(
        200,
      );

      await login(email).expect(401);
      await login(email, 'nueva-clave').expect(200);
    });

    it('desactivar corta la sesión abierta y activar devuelve el acceso', async () => {
      const { id, email } = await createUser({ role: 'ADMIN' });
      const session = (await login(email).expect(200)).body.access_token;

      const off = await send('patch', `/users/${id}/deactivate`).expect(200);
      expect(off.body.isActive).toBe(false);
      await send('get', '/users', undefined, session).expect(401);
      await login(email).expect(401);

      await send('patch', `/users/${id}/activate`).expect(200);
      await login(email).expect(200);
      await send('patch', `/users/${id}/deactivate`).expect(200);
    });

    it('busca por nombre o email, filtra y pagina', async () => {
      const tech = await createUser({ fullName: 'Zoe Busca' });
      const admin = await createUser({
        email: 'zoe.busca@example.com',
        fullName: 'Otra',
        role: 'ADMIN',
      });
      await send('patch', `/users/${admin.id}/deactivate`).expect(200);
      const ids = async (query: object) => {
        const { body } = await send('get', '/users').query(query).expect(200);
        return body.items.map((u: { id: string }) => u.id);
      };

      expect(await ids({ search: 'zoe' })).toEqual([tech.id]);
      expect(await ids({ search: 'BUSCA', includeInactive: true })).toEqual([
        admin.id,
        tech.id,
      ]);
      expect(
        await ids({ search: 'zoe', includeInactive: true, role: 'ADMIN' }),
      ).toEqual([admin.id]);
      const page = await send('get', '/users?limit=1&page=2').expect(200);
      expect(page.body).toMatchObject({ page: 2, limit: 1 });
      expect(page.body.items).toHaveLength(1);
      expect(page.body.total).toBeGreaterThan(1);
    });

    it('responde 404 si no existe y 400 si el id no es válido', async () => {
      const id = '00000000-0000-4000-8000-000000000000';
      for (const [method, url] of [
        ['get', `/users/${id}`],
        ['patch', `/users/${id}`],
        ['patch', `/users/${id}/deactivate`],
      ] as const) {
        const { body } = await send(method, url, {}).expect(404);
        expect(body.code).toBe('USER_NOT_FOUND');
      }
      await send('get', '/users/abc').expect(400);
    });
  });

  describe('último administrador', () => {
    it('no se puede desactivar ni pasar a técnico', async () => {
      const off = await send('patch', `/users/${adminId}/deactivate`).expect(
        400,
      );
      expect(off.body.code).toBe('LAST_ADMIN_REQUIRED');
      await send('patch', `/users/${adminId}`, { role: 'TECH' }).expect(400);
      await send('get', '/users').expect(200);
    });

    it('con dos bajas simultáneas siempre queda uno', async () => {
      for (let round = 0; round < 5; round++) {
        const other = await createUser({ role: 'ADMIN' });
        const responses = await Promise.all([
          send('patch', `/users/${adminId}/deactivate`),
          send('patch', `/users/${other.id}`, { role: 'TECH' }),
        ]);
        const admins: unknown[] = await dataSource.query(
          `SELECT id FROM users WHERE role = 'ADMIN' AND is_active`,
        );

        expect(admins).toHaveLength(1);
        expect(responses.filter((r) => r.status === 200)).toHaveLength(1);

        await dataSource.query(
          'UPDATE users SET is_active = true WHERE id = $1',
          [adminId],
        );
        await dataSource.query(`UPDATE users SET role = 'TECH' WHERE id = $1`, [
          other.id,
        ]);
      }
    });
  });

  // Al final: deja contados los intentos fallidos de este origen.
  describe('límite de intentos', () => {
    it('al sexto intento bloquea esa cuenta, exista o no, y no las demás', async () => {
      const { email } = await createUser();
      for (const account of [email, 'nadie@example.com']) {
        for (let i = 0; i < 5; i++) await login(account, 'mala').expect(401);

        // Falsificar la IP de origen no sirve para evitarlo.
        const { body } = await login(account)
          .set('X-Forwarded-For', '9.9.9.9')
          .set('Accept-Language', 'es')
          .expect(429);
        expect(body).toMatchObject({
          code: 'TOO_MANY_LOGIN_ATTEMPTS',
          message: 'Demasiados intentos fallidos. Probá de nuevo en 15 min.',
        });
      }

      await login('ada@example.com').expect(200);
    });

    it('los intentos simultáneos no esquivan el límite', async () => {
      const { email } = await createUser();
      const responses = await Promise.all(
        Array.from({ length: 12 }, () => login(email, 'mala')),
      );

      expect(
        responses.filter((r) => r.status === 401).length,
      ).toBeLessThanOrEqual(5);
    });
  });
});
