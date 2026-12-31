import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  isISO8601,
  MaxLength,
  MinLength,
} from 'class-validator';

// Reglas con parámetros: el contexto lleva el valor hasta el mensaje traducido.

export const MaxChars = (max: number) =>
  MaxLength(max, { context: { max: String(max) } });

export const MinChars = (min: number) =>
  MinLength(min, { context: { min: String(min) } });

export const IsOneOf = (values: Record<string, string>) =>
  IsEnum(values, { context: { values: Object.values(values).join(', ') } });

/** Fecha ISO 8601 que existe en el calendario. Llega al caso de uso como Date. */
export const IsIsoDate = () =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      isISO8601(value, { strict: true }) ? new Date(value as string) : value,
    ),
    IsDate(),
  );
