import 'reflect-metadata';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export enum NodeEnv {
  DEVELOPMENT = 'development',
  TEST = 'test',
  PRODUCTION = 'production',
}

// Las variables de entorno siempre son texto: 'false' no debe valer true.
// Un valor desconocido se deja igual para que @IsBoolean lo rechace.
const ToBoolean = () =>
  Transform(({ value }: { value: unknown }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  });

const ORIGIN = String.raw`https?://[^\s,/]+`;
const ORIGINS = new RegExp(`^(\\*|${ORIGIN}(\\s*,\\s*${ORIGIN})*)$`);

export class EnvironmentVariables {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv = NodeEnv.DEVELOPMENT;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  // Cantidad de proxies delante de la API, para conocer la IP real de cada pedido
  // (la usa el límite de intentos de inicio de sesión). Si es menor a la real,
  // todos comparten la IP del proxy; si es mayor, la IP se puede falsificar.
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10)
  TRUST_PROXY: number = 0;

  // Sitios que pueden usar la API desde un navegador, separados por comas.
  @Matches(ORIGINS, {
    message:
      'CORS_ORIGINS debe ser * o una lista como https://sitio.com,http://localhost:5173 (sin barra final)',
  })
  CORS_ORIGINS: string = '*';

  @IsString()
  @IsNotEmpty()
  DB_HOST: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  DB_PORT: number = 5432;

  @IsString()
  @IsNotEmpty()
  DB_USERNAME: string;

  @IsString()
  @IsNotEmpty()
  DB_PASSWORD: string;

  @IsString()
  @IsNotEmpty()
  DB_DATABASE: string;

  @ToBoolean()
  @IsBoolean()
  DB_SSL: boolean = false;

  // Solo debería desactivarse con certificados autofirmados.
  @ToBoolean()
  @IsBoolean()
  DB_SSL_REJECT_UNAUTHORIZED: boolean = true;

  // Aplica las migraciones pendientes al arrancar la API.
  @ToBoolean()
  @IsBoolean()
  DB_MIGRATIONS_RUN: boolean = false;

  @IsString()
  @MinLength(8)
  JWT_SECRET: string;
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, {
    exposeDefaultValues: true,
  });
  const errors = validateSync(env, { skipMissingProperties: false });

  if (errors.length > 0) {
    // Se informa la regla incumplida, nunca el valor: puede ser un secreto.
    const detail = errors
      .flatMap((error) => Object.values(error.constraints ?? {}))
      .map((message) => `  - ${message}`)
      .join('\n');
    throw new Error(`Configuración de entorno inválida:\n${detail}`);
  }

  return env;
}
