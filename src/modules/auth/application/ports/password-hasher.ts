export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;
  /**
   * Sin hash (cuenta inexistente) devuelve false, pero tarda lo mismo: el tiempo
   * de respuesta no debe revelar qué cuentas existen.
   */
  abstract matches(password: string, hash?: string): Promise<boolean>;
}
