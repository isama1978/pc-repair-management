/** Contraseña de las cuentas de demostración en una base local. Es pública. */
export const LOCAL_PASSWORD = 'demo1234';

// "db" es el servicio de docker-compose.yml.
const LOCAL_HOSTS = ['localhost', '127.0.0.1', 'db'];

/**
 * En una base remota exige elegir la contraseña: con la que figura en el código,
 * cualquiera podría entrar como administrador.
 */
export function resolvePassword(host?: string, chosen?: string): string {
  const password = chosen || LOCAL_PASSWORD;
  const isLocal = !!host && LOCAL_HOSTS.includes(host);
  if (!isLocal && password === LOCAL_PASSWORD) {
    throw new Error(
      'La base no es local: definí SEED_PASSWORD con una contraseña propia para las cuentas de demostración.',
    );
  }
  return password;
}
