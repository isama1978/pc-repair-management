import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  isISO8601,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

// Reglas con parámetros: el contexto lleva el valor hasta el mensaje traducido.
// También completan la documentación de la API, para no repetir los límites.

export const MaxChars = (max: number) =>
  applyDecorators(
    MaxLength(max, { context: { max: String(max) } }),
    ApiProperty({ maxLength: max }),
  );

export const MinChars = (min: number) =>
  applyDecorators(
    MinLength(min, { context: { min: String(min) } }),
    ApiProperty({ minLength: min }),
  );

export const AtLeast = (min: number) =>
  applyDecorators(
    Min(min, { context: { min: String(min) } }),
    ApiProperty({ minimum: min }),
  );

export const AtMost = (max: number) =>
  applyDecorators(
    Max(max, { context: { max: String(max) } }),
    ApiProperty({ maximum: max }),
  );

export const IsOneOf = (values: Record<string, string>) =>
  applyDecorators(
    IsEnum(values, { context: { values: Object.values(values).join(', ') } }),
    ApiProperty({ enum: values }),
  );

/** El campo puede faltar, pero no ser null. */
export const NotNull = () =>
  ValidateIf((_: object, value: unknown) => value !== undefined);

export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/** En una URL todo es texto: convierte "true" y "false". */
export const IsBooleanText = () =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      value === 'true' ? true : value === 'false' ? false : value,
    ),
    IsBoolean(),
  );

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Fecha ISO 8601 que existe en el calendario. Llega al caso de uso como Date.
 * Sin hora es el comienzo del día en UTC, o el final con endOfDay.
 */
export const IsIsoDate = ({ endOfDay = false } = {}) =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) => {
      if (!isISO8601(value, { strict: true })) return value;
      const text = value as string;
      return new Date(
        endOfDay && DATE_ONLY.test(text) ? `${text}T23:59:59.999Z` : text,
      );
    }),
    IsDate(),
    ApiProperty({ type: String, format: 'date' }),
  );
