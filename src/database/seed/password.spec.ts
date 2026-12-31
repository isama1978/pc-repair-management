import { LOCAL_PASSWORD, resolvePassword } from './password';

describe('Contraseña de las cuentas de demostración', () => {
  it('en una base local usa la conocida, salvo que se elija otra', () => {
    expect(resolvePassword('localhost')).toBe(LOCAL_PASSWORD);
    expect(resolvePassword('db', '')).toBe(LOCAL_PASSWORD);
    expect(resolvePassword('localhost', 'otra-clave')).toBe('otra-clave');
  });

  it('en una base remota exige una propia', () => {
    for (const chosen of [undefined, '', LOCAL_PASSWORD]) {
      expect(() => resolvePassword('remota.example', chosen)).toThrow(
        'SEED_PASSWORD',
      );
      expect(() => resolvePassword(undefined, chosen)).toThrow('SEED_PASSWORD');
    }
    expect(resolvePassword('remota.example', 'otra-clave')).toBe('otra-clave');
  });
});
