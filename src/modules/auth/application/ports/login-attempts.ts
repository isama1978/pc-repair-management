export interface LoginSource {
  email: string;
  ip: string;
}

export abstract class LoginAttempts {
  /**
   * Cuenta un intento antes de comprobar la contraseña, para que muchos pedidos
   * simultáneos no esquiven el límite. Lanza una excepción si ya se alcanzó.
   */
  abstract register(source: LoginSource): void;
  /** El intento fue válido: deja de contar como fallido. */
  abstract succeed(source: LoginSource): void;
}
