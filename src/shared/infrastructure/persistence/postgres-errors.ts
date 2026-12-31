import { QueryFailedError } from 'typeorm';

// https://www.postgresql.org/docs/current/errcodes-appendix.html
const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const NOT_NULL_VIOLATION = '23502';
const CHECK_VIOLATION = '23514';
const DATA_EXCEPTION_CLASS = '22';

const codeOf = (error: unknown): string | undefined =>
  error instanceof QueryFailedError
    ? (error.driverError as { code?: string }).code
    : undefined;

export const isUniqueViolation = (error: unknown): boolean =>
  codeOf(error) === UNIQUE_VIOLATION;

export const isForeignKeyViolation = (
  error: unknown,
  column: string,
): boolean =>
  codeOf(error) === FOREIGN_KEY_VIOLATION &&
  !!(
    (error as QueryFailedError).driverError as { constraint?: string }
  ).constraint?.includes(column);

/** El valor no es válido para su columna: muy largo, fuera de rango o nulo. */
export const isInvalidDataError = (
  error: unknown,
): error is QueryFailedError => {
  const code = codeOf(error);
  return (
    code === NOT_NULL_VIOLATION ||
    code === CHECK_VIOLATION ||
    !!code?.startsWith(DATA_EXCEPTION_CLASS)
  );
};
