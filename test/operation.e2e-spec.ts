import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { logRequests } from '../src/shared/infrastructure/http/request-log';

const UUID = /^[0-9a-f-]{36}$/;

describe('Operación de la API (e2e)', () => {
  let app: INestApplication<App>;
  const get = (url: string) => request(app.getHttpServer()).get(url);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    // El mismo registro que usa producción.
    app.use('/log-json', logRequests({ json: true }));
    configureApp(app);
    await app.listen(0);
  }, 30_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => app?.close());

  describe('/health', () => {
    it('responde sin sesión y sin consultar la base', async () => {
      const query = jest.spyOn(app.get(DataSource), 'query');
      const { body } = await get('/health').expect(200);
      expect(body).toEqual({ status: 'ok' });
      expect(query).not.toHaveBeenCalled();
    });

    it('/ready comprueba la base', async () => {
      await get('/health/ready').expect(200);
    });

    it('/ready da 503 sin detalles si la base falla', async () => {
      const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      jest
        .spyOn(app.get(DataSource), 'query')
        .mockRejectedValue(new Error('host secreto'));

      const { body } = await get('/health/ready?lang=es').expect(503);
      expect(body).toMatchObject({
        code: 'SERVICE_UNAVAILABLE',
        message:
          'El servicio no está disponible. Probá de nuevo en unos minutos.',
      });
      expect(JSON.stringify(body)).not.toContain('secreto');
      expect(error).toHaveBeenCalledWith('host secreto');
    });
  });

  it('envía cabeceras de seguridad y no revela la tecnología', async () => {
    const { headers } = await get('/health').expect(200);
    expect(headers).toMatchObject({
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'SAMEORIGIN',
      'content-security-policy': expect.stringContaining("script-src 'self'"),
      'strict-transport-security': expect.any(String),
    });
    expect(headers['x-powered-by']).toBeUndefined();
  });

  it('la página de documentación cumple la política de contenido', async () => {
    const { text } = await get('/docs').expect(200);
    const scripts = [...text.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
    expect(scripts.length).toBeGreaterThan(0);
    // Solo archivos propios: ni código en la página ni otros sitios.
    for (const [, attributes, inline] of scripts) {
      expect(attributes).toMatch(/src=["']\.?\//);
      expect(inline.trim()).toBe('');
    }
  });

  describe('CORS', () => {
    it.each(['https://frontend.example', 'http://localhost:5173'])(
      'permite a %s',
      async (origin) => {
        const { headers } = await get('/health').set('Origin', origin);
        expect(headers['access-control-allow-origin']).toBe(origin);
        expect(headers['access-control-expose-headers']).toBe('X-Request-Id');

        const preflight = await request(app.getHttpServer())
          .options('/orders')
          .set('Origin', origin)
          .set('Access-Control-Request-Method', 'PATCH')
          .set('Access-Control-Request-Headers', 'authorization')
          .expect(204);
        expect(preflight.headers['access-control-allow-origin']).toBe(origin);
        expect(preflight.headers['access-control-allow-headers']).toBe(
          'authorization',
        );
      },
    );

    it.each(['https://otro.example', 'https://frontend.example.otro.com'])(
      'no permite a %s',
      async (origin) => {
        const { headers } = await get('/health').set('Origin', origin);
        expect(headers['access-control-allow-origin']).toBeUndefined();
      },
    );
  });

  describe('registro de pedidos', () => {
    const entries = (log: jest.SpyInstance) => log.mock.calls.map(([m]) => m);

    it('en producción registra datos separados, sin parámetros', async () => {
      const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
      await get('/log-json?dni=30111222').expect(404);
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(entries(log)).toContainEqual({
        requestId: expect.stringMatching(UUID),
        method: 'GET',
        path: '/log-json',
        status: 404,
        durationMs: expect.any(Number),
        userId: undefined,
        aborted: false,
      });
      expect(JSON.stringify(entries(log))).not.toContain('30111222');
    });

    it('no registra los controles de estado correctos', async () => {
      const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
      await get('/health').expect(200);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(entries(log)).toEqual([]);
    });

    it('un error interno se puede buscar por el identificador recibido', async () => {
      const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      jest
        .spyOn(app.get(DataSource).manager, 'getRepository')
        .mockImplementation(() => {
          throw new Error('falla simulada');
        });
      const { headers, body } = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'a@example.com', password: 'secreto1' })
        .expect(500);

      expect(headers['x-request-id']).toMatch(UUID);
      expect(error).toHaveBeenCalledWith(
        { requestId: headers['x-request-id'], error: 'falla simulada' },
        expect.stringContaining('falla simulada'),
      );
      expect(JSON.stringify(body)).not.toContain('simulada');
    });
  });
});
