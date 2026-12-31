import {
  MAX_PER_ACCOUNT,
  MAX_PER_IP,
  MemoryLoginAttempts,
  WINDOW_MINUTES,
} from './memory-login-attempts';

describe('MemoryLoginAttempts', () => {
  let attempts: MemoryLoginAttempts;
  const fail = (email: string, ip = '1.1.1.1', times = 1) => {
    for (let i = 0; i < times; i++) attempts.register({ email, ip });
  };

  beforeEach(() => {
    jest.useFakeTimers();
    attempts = new MemoryLoginAttempts();
  });
  afterEach(() => jest.useRealTimers());

  it('bloquea una cuenta desde el origen que falló, no desde otros', () => {
    fail('ana', '1.1.1.1', MAX_PER_ACCOUNT);

    expect(() => fail('ana')).toThrow('TOO_MANY_LOGIN_ATTEMPTS');
    expect(() => fail('ana', '2.2.2.2')).not.toThrow();
    expect(() => fail('eva')).not.toThrow();
  });

  it('bloquea un origen que prueba muchas cuentas', () => {
    for (let i = 0; i < MAX_PER_IP; i++) fail(`cuenta-${i}`);

    expect(() => fail('otra')).toThrow('TOO_MANY_LOGIN_ATTEMPTS');
  });

  it('se libera al vencer el plazo, que no se extiende al insistir', () => {
    fail('ana', '1.1.1.1', MAX_PER_ACCOUNT);
    jest.advanceTimersByTime((WINDOW_MINUTES - 1) * 60_000);
    try {
      fail('ana');
      throw new Error('debía estar bloqueada');
    } catch (error) {
      expect(error).toMatchObject({
        type: 'TOO_MANY_REQUESTS',
        args: { minutes: 1 },
      });
    }

    jest.advanceTimersByTime(60_000);
    expect(() => fail('ana')).not.toThrow();
  });

  it('los ingresos correctos no cuentan', () => {
    for (let i = 0; i < MAX_PER_IP * 2; i++) {
      fail('ana');
      attempts.succeed({ email: 'ana', ip: '1.1.1.1' });
    }

    expect(() => fail('ana', '1.1.1.1', MAX_PER_ACCOUNT)).not.toThrow();
  });
});
