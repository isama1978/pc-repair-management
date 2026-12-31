/* Carga los datos de demostración: npm run seed */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { USERS } from './demo-data';
import { seedDatabase } from './seed-database';
import { resolvePassword } from './password';

async function main() {
  // AppModule ya cargó el archivo .env en process.env.
  const { DB_HOST, SEED_PASSWORD } = process.env;
  const password = resolvePassword(DB_HOST, SEED_PASSWORD);

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const { users, clients, inventory, orders } = await seedDatabase(
      app,
      password,
    );
    console.log(
      `Agregados: ${users} usuarios, ${clients} clientes, ${inventory} repuestos y ${orders} órdenes.`,
    );
    console.log(`Cuentas: ${USERS.map(({ email }) => email).join(', ')}`);
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
