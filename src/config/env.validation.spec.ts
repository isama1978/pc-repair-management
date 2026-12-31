import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const valid = {
    DB_HOST: 'localhost',
    DB_USERNAME: 'user',
    DB_PASSWORD: 'pass',
    DB_DATABASE: 'db',
    JWT_SECRET: 'un-secreto-de-prueba',
  };

  it('completa los valores por defecto', () => {
    expect(validateEnv(valid)).toMatchObject({
      PORT: 3000,
      DB_PORT: 5432,
      DB_SSL: false,
      DB_SSL_REJECT_UNAUTHORIZED: true,
      DB_MIGRATIONS_RUN: false,
    });
  });

  it('convierte números y booleanos, incluido "false"', () => {
    const env = validateEnv({ ...valid, DB_PORT: '6000', DB_SSL: 'false' });

    expect(env.DB_PORT).toBe(6000);
    expect(env.DB_SSL).toBe(false);
    expect(validateEnv({ ...valid, DB_SSL: 'true' }).DB_SSL).toBe(true);
  });

  it.each(['DB_HOST', 'DB_PASSWORD', 'JWT_SECRET'])('exige %s', (key) => {
    expect(() => validateEnv({ ...valid, [key]: undefined })).toThrow(key);
  });

  it('rechaza valores inválidos sin mostrarlos', () => {
    expect(() => validateEnv({ ...valid, DB_SSL: 'quizas' })).toThrow('DB_SSL');
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'corto' })).toThrow(
      /^(?!.*corto)/s,
    );
  });

  it.each(['*', 'https://a.com', 'https://a.com, http://localhost:5173'])(
    'acepta CORS_ORIGINS = %s',
    (value) => {
      const env = validateEnv({ ...valid, CORS_ORIGINS: value });
      expect(env.CORS_ORIGINS).toBe(value);
    },
  );

  it.each(['', 'a.com', 'https://a.com/', 'https://a.com,*', 'https://a.com,'])(
    'rechaza CORS_ORIGINS = "%s"',
    (value) => {
      expect(() => validateEnv({ ...valid, CORS_ORIGINS: value })).toThrow(
        'CORS_ORIGINS',
      );
    },
  );
});
