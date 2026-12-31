import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const MAX_WARNINGS = 5;

/**
 * Avisa en el log si TRUST_PROXY no coincide con los proxies que atravesó el
 * pedido. Cada proxy agrega una dirección a X-Forwarded-For. No registra las IP.
 */
export function checkTrustProxy(trusted: number) {
  const logger = new Logger('TrustProxy');
  const reported = new Set<number>();

  return (request: Request, _response: Response, next: NextFunction) => {
    const proxies = (request.get('x-forwarded-for') ?? '')
      .split(',')
      .filter((address) => address.trim()).length;

    // Quien llama puede agregar direcciones: un aviso por cantidad, y con tope.
    if (
      proxies !== trusted &&
      !reported.has(proxies) &&
      reported.size < MAX_WARNINGS
    ) {
      reported.add(proxies);
      logger.warn(
        `TRUST_PROXY es ${trusted}, pero el pedido pasó por ${proxies} proxies`,
      );
    }
    next();
  };
}
