// Los e2e escriben en la base: se definen todas las variables de conexión para
// que nunca se use la del archivo .env. Por defecto apunta al servicio db-test
// de docker-compose.yml; solo se puede cambiar con variables TEST_DB_*.
Object.assign(process.env, {
  NODE_ENV: 'test',
  DB_HOST: process.env.TEST_DB_HOST ?? 'localhost',
  DB_PORT: process.env.TEST_DB_PORT ?? '5433',
  DB_USERNAME: process.env.TEST_DB_USERNAME ?? 'taller',
  DB_PASSWORD: process.env.TEST_DB_PASSWORD ?? 'taller',
  DB_DATABASE: process.env.TEST_DB_DATABASE ?? 'taller_test',
  DB_SSL: 'false',
  DB_MIGRATIONS_RUN: 'true',
  CORS_ORIGINS: 'https://frontend.example, http://localhost:5173',
  JWT_SECRET: 'secreto-solo-para-tests',
});
