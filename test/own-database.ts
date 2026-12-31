import { DataSource } from 'typeorm';

/**
 * Crea una base vacía para un archivo de tests que necesita controlar todos los
 * datos. La aplicación debe crearse después; close() la borra.
 */
export async function useOwnDatabase(prefix: string) {
  const shared = process.env.DB_DATABASE!;
  const name = `${prefix}_e2e_${Date.now()}`;
  const maintenance = await new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: shared,
  }).initialize();
  await maintenance.query(`CREATE DATABASE ${name}`);
  process.env.DB_DATABASE = name;

  return {
    name,
    close: async () => {
      process.env.DB_DATABASE = shared;
      await maintenance.query(`DROP DATABASE IF EXISTS ${name}`);
      await maintenance.destroy();
    },
  };
}
