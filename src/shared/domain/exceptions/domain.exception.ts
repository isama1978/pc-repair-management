/** Clase de error. Quien lo muestra decide cómo representarla (en HTTP, un código). */
export type DomainErrorType =
  | 'INVALID'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'TOO_MANY_REQUESTS';

export class DomainException extends Error {
  constructor(
    /** Código estable, que también es la clave de su traducción. */
    public readonly code: string,
    public readonly type: DomainErrorType = 'INVALID',
    /** Valores que se insertan en el mensaje traducido. */
    public readonly args?: Record<string, unknown>,
  ) {
    super(code);
    this.name = this.constructor.name;
  }
}
