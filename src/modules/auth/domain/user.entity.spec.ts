import { ensureValidPassword } from './password';
import { User } from './user.entity';
import { UserRole } from '../../../shared/domain/user-role';

describe('User', () => {
  const data = {
    email: ' Ana@Example.COM ',
    fullName: ' Ana ',
    role: UserRole.TECH,
    passwordHash: 'hash',
  };

  it('nace activo, con el email en minúsculas y sin espacios', () => {
    expect(User.create(data)).toMatchObject({
      email: 'ana@example.com',
      fullName: 'Ana',
      isActive: true,
    });
  });

  it.each([
    '',
    'ana',
    'ana@',
    '@example.com',
    'ana@example',
    'a b@example.com',
  ])('rechaza el email "%s" al crear y al editar', (email) => {
    expect(() => User.create({ ...data, email })).toThrow('INVALID_EMAIL');
    expect(() => User.create(data).update({ email })).toThrow('INVALID_EMAIL');
  });

  it('exige el nombre', () => {
    expect(() => User.create({ ...data, fullName: '  ' })).toThrow(
      'USER_NAME_REQUIRED',
    );
  });

  it('al editar cambia solo lo indicado', () => {
    const user = User.create(data);
    user.update({ role: UserRole.ADMIN });

    expect(user).toMatchObject({
      email: 'ana@example.com',
      fullName: 'Ana',
      role: UserRole.ADMIN,
      passwordHash: 'hash',
    });
  });

  it('acepta un usuario ya guardado aunque su email no cumpla la regla', () => {
    expect(
      () => new User({ ...data, email: 'viejo', isActive: true }),
    ).not.toThrow();
  });
});

describe('ensureValidPassword', () => {
  it('exige 6 caracteres', () => {
    expect(() => ensureValidPassword('12345')).toThrow('PASSWORD_TOO_SHORT');
    expect(() => ensureValidPassword('123456')).not.toThrow();
  });

  it('no supera los 72 bytes que usa bcrypt', () => {
    expect(() => ensureValidPassword('a'.repeat(72))).not.toThrow();
    // 37 letras, pero 74 bytes.
    expect(() => ensureValidPassword('ñ'.repeat(37))).toThrow(
      'PASSWORD_TOO_LONG',
    );
  });
});
