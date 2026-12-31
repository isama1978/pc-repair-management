import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { User } from '../domain/user.entity';
import { UserRole } from '../../../shared/domain/user-role';
import { UserRepository } from '../domain/user.repository';
import { CreateUserUseCase } from './create-user.use-case';
import { LoginUseCase } from './login.use-case';
import { PasswordHasher } from './ports/password-hasher';
import { QueryUsersUseCase } from './query-users.use-case';
import { UpdateUserUseCase } from './update-user.use-case';

/** Como una base real, devuelve copias: editar una no cambia lo guardado. */
const copy = ({ id, email, fullName, role, isActive, passwordHash }: User) =>
  new User({ id, email, fullName, role, isActive, passwordHash });

class FakeUsers extends UserRepository {
  constructor(private readonly users: User[]) {
    super();
  }
  private find(matches: (user: User) => boolean) {
    const found = this.users.find(matches);
    return found ? copy(found) : null;
  }
  findById = async (id: string) => this.find((u) => u.id === id);
  findByIdForUpdate = this.findById;
  findByEmail = async (email: string) => this.find((u) => u.email === email);
  findActiveAdminsForUpdate = async () =>
    this.users.filter((u) => u.isActiveAdmin).map(copy);
  search = async () => ({ items: this.users, total: this.users.length });
  save = jest.fn(async (user: User) => user);
  update = jest.fn(async () => undefined);
}

const user = (id: string, role: UserRole, isActive = true) =>
  new User({
    id,
    role,
    isActive,
    email: `${id}@example.com`,
    fullName: id,
    passwordHash: 'hash:secreto1',
  });

const hasher: PasswordHasher = {
  hash: async (password) => `hash:${password}`,
  matches: async (password, hash) => hash === `hash:${password}`,
};
const unitOfWork: UnitOfWork = { run: (work) => work() };

describe('CreateUserUseCase', () => {
  const data = { fullName: 'Ana', role: UserRole.TECH, password: 'secreto1' };

  it('guarda el hash y no la contraseña', async () => {
    const users = new FakeUsers([]);
    const created = await new CreateUserUseCase(users, hasher).execute({
      ...data,
      email: 'ana@example.com',
    });

    expect(created.passwordHash).toBe('hash:secreto1');
    expect(users.save).toHaveBeenCalledTimes(1);
  });

  it('rechaza un email en uso aunque cambien las mayúsculas', async () => {
    const users = new FakeUsers([user('ana', UserRole.TECH)]);

    await expect(
      new CreateUserUseCase(users, hasher).execute({
        ...data,
        email: 'ANA@example.com',
      }),
    ).rejects.toThrow('EMAIL_ALREADY_EXISTS');
    expect(users.save).not.toHaveBeenCalled();
  });
});

describe('UpdateUserUseCase', () => {
  const setup = (...list: User[]) => {
    const users = new FakeUsers(list);
    return {
      users,
      useCase: new UpdateUserUseCase(unitOfWork, users, hasher),
    };
  };

  it('no deja al sistema sin administradores activos', async () => {
    const { users, useCase } = setup(
      user('ada', UserRole.ADMIN),
      user('inactiva', UserRole.ADMIN, false),
      user('teo', UserRole.TECH),
    );

    await expect(useCase.setActive('ada', false)).rejects.toThrow(
      'LAST_ADMIN_REQUIRED',
    );
    expect(users.update).not.toHaveBeenCalled();
  });

  it('tampoco permite quitarle el rol al último', async () => {
    const { useCase } = setup(user('ada', UserRole.ADMIN));

    await expect(
      useCase.execute('ada', { role: UserRole.TECH }),
    ).rejects.toThrow('LAST_ADMIN_REQUIRED');
  });

  it('permite editar otros datos del último administrador', async () => {
    const { useCase } = setup(user('ada', UserRole.ADMIN));

    const updated = await useCase.execute('ada', {
      fullName: 'Ada L.',
      password: 'otra-clave',
    });
    expect(updated).toMatchObject({
      fullName: 'Ada L.',
      passwordHash: 'hash:otra-clave',
    });
  });

  it('permite desactivar a un administrador si queda otro', async () => {
    const { useCase } = setup(
      user('ada', UserRole.ADMIN),
      user('eva', UserRole.ADMIN),
    );

    expect((await useCase.setActive('ada', false)).isActive).toBe(false);
  });

  it('permite desactivar a un técnico con un solo administrador', async () => {
    const { useCase } = setup(
      user('ada', UserRole.ADMIN),
      user('teo', UserRole.TECH),
    );

    expect((await useCase.setActive('teo', false)).isActive).toBe(false);
  });

  it('informa si el usuario no existe', async () => {
    await expect(setup().useCase.setActive('x', true)).rejects.toThrow(
      'USER_NOT_FOUND',
    );
  });
});

describe('UpdateUserUseCase: email', () => {
  const setup = () =>
    new UpdateUserUseCase(
      unitOfWork,
      new FakeUsers([user('ana', UserRole.TECH), user('eva', UserRole.TECH)]),
      hasher,
    );

  it('rechaza el de otro usuario y acepta reenviar el propio', async () => {
    await expect(
      setup().execute('ana', { email: 'EVA@example.com' }),
    ).rejects.toThrow('EMAIL_ALREADY_EXISTS');
    const ana = await setup().execute('ana', { email: 'ana@example.com' });
    expect(ana.email).toBe('ana@example.com');
  });

  it('rechaza una contraseña corta', async () => {
    await expect(setup().execute('ana', { password: '123' })).rejects.toThrow(
      'PASSWORD_TOO_SHORT',
    );
  });
});

describe('QueryUsersUseCase', () => {
  const query = new QueryUsersUseCase(
    new FakeUsers([
      user('ana', UserRole.TECH),
      user('baja', UserRole.TECH, false),
    ]),
  );

  it('una sesión solo es vigente si el usuario existe y está activo', async () => {
    expect((await query.findActive('ana'))?.id).toBe('ana');
    expect(await query.findActive('baja')).toBeNull();
    expect(await query.findActive('x')).toBeNull();
  });

  it('muestra también a los desactivados e informa si no existe', async () => {
    expect((await query.findById('baja')).isActive).toBe(false);
    await expect(query.findById('x')).rejects.toThrow('USER_NOT_FOUND');
    expect((await query.search({}, { page: 1, limit: 20 })).total).toBe(2);
  });
});

describe('LoginUseCase', () => {
  const setup = () => {
    const attempts = { register: jest.fn(), succeed: jest.fn() };
    const tokens = { sign: jest.fn(async () => 'token') };
    const users = new FakeUsers([
      user('ana', UserRole.TECH),
      user('baja', UserRole.TECH, false),
    ]);
    const useCase = new LoginUseCase(users, hasher, tokens, attempts);
    const login = (email: string, password = 'secreto1') =>
      useCase.execute({ email, password, ip: '1.1.1.1' });
    return { attempts, tokens, login };
  };

  it('devuelve el token y descuenta el intento', async () => {
    const { attempts, login } = setup();

    expect((await login('ANA@example.com')).token).toBe('token');
    expect(attempts.succeed).toHaveBeenCalledWith({
      email: 'ana@example.com',
      ip: '1.1.1.1',
    });
  });

  it.each([
    ['cuenta inexistente', 'nadie@example.com', 'secreto1'],
    ['contraseña incorrecta', 'ana@example.com', 'otra'],
    ['cuenta desactivada', 'baja@example.com', 'secreto1'],
  ])('%s: mismo error y el intento queda contado', async (_, email, pass) => {
    const { attempts, tokens, login } = setup();

    await expect(login(email, pass)).rejects.toThrow('INVALID_CREDENTIALS');
    expect(attempts.register).toHaveBeenCalledTimes(1);
    expect(attempts.succeed).not.toHaveBeenCalled();
    expect(tokens.sign).not.toHaveBeenCalled();
  });
});
