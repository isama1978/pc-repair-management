import type { ValidationError } from '@nestjs/common';

export interface InvalidField {
  field: string;
  /** Regla de class-validator que falló. Es la clave en validation.json. */
  constraint: string;
  args?: Record<string, unknown>;
  /** Mensaje original, por si la regla no tiene traducción. */
  fallback: string;
}

export class ValidationException extends Error {
  readonly fields: InvalidField[];

  constructor(errors: ValidationError[]) {
    super('VALIDATION_ERROR');
    this.fields = errors.flatMap((error) => toFields(error));
  }
}

function toFields(error: ValidationError, parent = ''): InvalidField[] {
  const field = `${parent}${error.property}`;
  const own = Object.entries(error.constraints ?? {}).map(
    ([constraint, fallback]) => ({
      field,
      constraint,
      args: error.contexts?.[constraint] as Record<string, unknown> | undefined,
      fallback,
    }),
  );
  const nested = (error.children ?? []).flatMap((child) =>
    toFields(child, `${field}.`),
  );
  return [...own, ...nested];
}
