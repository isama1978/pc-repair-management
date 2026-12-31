import { readFileSync } from 'fs';
import { join } from 'path';
import { applyDecorators } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ErrorResponse } from './error.response';

const MESSAGES = JSON.parse(
  readFileSync(join(__dirname, '../../../../i18n/es/errors.json'), 'utf8'),
) as Record<string, string>;

const SAMPLE_VALUES: Record<string, string> = {
  dni: '30111222',
  sku: 'SSD-480',
  email: 'ana@example.com',
  minutes: '15',
  from: 'RECIBIDO',
  to: 'LISTO',
  status: 'RECIBIDO',
  requested: '3',
  current: '1',
};

const example = (statusCode: number, code: string) => {
  if (!MESSAGES[code]) throw new Error(`Error sin traducción: ${code}`);
  return {
    statusCode,
    code,
    message: MESSAGES[code].replace(
      /\{(\w+)\}/g,
      (_, name: string) => SAMPLE_VALUES[name] ?? name,
    ),
    details:
      code === 'VALIDATION_ERROR'
        ? [{ field: 'notes', message: 'No puede estar vacío.' }]
        : [],
    timestamp: '2026-03-15T12:00:00.000Z',
  };
};

/** Documenta los errores de una ruta: códigos de error por estado HTTP. */
export const ApiErrors = (codesByStatus: Record<number, string[]>) =>
  applyDecorators(
    ApiExtraModels(ErrorResponse),
    ...Object.entries(codesByStatus).map(([status, codes]) =>
      ApiResponse({
        status: Number(status),
        description: codes.join(', '),
        content: {
          'application/json': {
            schema: { $ref: getSchemaPath(ErrorResponse) },
            examples: Object.fromEntries(
              codes.map((code) => [
                code,
                { value: example(Number(status), code) },
              ]),
            ),
          },
        },
      }),
    ),
  );
