import { Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { checkTrustProxy } from './proxy-check';

describe('checkTrustProxy', () => {
  const setup = (trusted: number) => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const next = jest.fn();
    const check = checkTrustProxy(trusted);
    const pass = (header?: string) =>
      check({ get: () => header } as unknown as Request, {} as Response, next);
    return { warn, next, pass };
  };
  afterEach(() => jest.restoreAllMocks());

  it('informa la cantidad de proxies una sola vez y sin las IP', () => {
    const { warn, next, pass } = setup(0);
    pass('1.1.1.1, 2.2.2.2, 3.3.3.3');
    pass('4.4.4.4, 5.5.5.5, 6.6.6.6');

    expect(warn.mock.calls).toEqual([
      ['TRUST_PROXY es 0, pero el pedido pasó por 3 proxies'],
    ]);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it.each([
    [0, undefined],
    [2, '1.1.1.1, 2.2.2.2'],
  ])('no avisa si coincide (%s)', (trusted, header) => {
    const { warn, pass } = setup(trusted);
    pass(header);
    expect(warn).not.toHaveBeenCalled();
  });

  it('un pedido falsificado no puede llenar el log', () => {
    const { warn, pass } = setup(0);
    for (let i = 1; i <= 50; i++) pass(Array(i).fill('1.1.1.1').join(','));
    expect(warn).toHaveBeenCalledTimes(5);
  });
});
