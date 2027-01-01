import { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { InitialSchema1767200000000 } from '../database/migrations/1767200000000-InitialSchema';
import { DeliveryAndCancellation1767300000000 } from '../database/migrations/1767300000000-DeliveryAndCancellation';
import { StockMovements1767400000000 } from '../database/migrations/1767400000000-StockMovements';
import { OrderModifyDateWithTimeZone1767500000000 } from '../database/migrations/1767500000000-OrderModifyDateWithTimeZone';
import { EnvironmentVariables } from './env.validation';

// Única fuente de la conexión: la usan la API y la CLI de migraciones.
export function buildDatabaseOptions(
  env: EnvironmentVariables,
): PostgresConnectionOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_DATABASE,
    ssl: env.DB_SSL
      ? { rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED }
      : false,
    synchronize: false,
    logging: false,
    migrations: [
      InitialSchema1767200000000,
      DeliveryAndCancellation1767300000000,
      StockMovements1767400000000,
      OrderModifyDateWithTimeZone1767500000000,
    ],
    migrationsRun: env.DB_MIGRATIONS_RUN,
  };
}
