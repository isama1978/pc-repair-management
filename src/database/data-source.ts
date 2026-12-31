/* Conexión para la CLI de TypeORM (scripts migration:* de package.json). */
import 'reflect-metadata';
import { existsSync } from 'fs';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { buildDatabaseOptions } from '../config/database.config';
import { validateEnv } from '../config/env.validation';

// No pisa las variables que ya estén definidas en el entorno.
if (existsSync('.env')) process.loadEnvFile('.env');

export default new DataSource({
  ...buildDatabaseOptions(validateEnv(process.env)),
  entities: [path.join(__dirname, '..', '**', '*.orm-entity.{ts,js}')],
});
