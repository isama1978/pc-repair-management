import { randomUUID } from 'crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export const REQUEST_ID_HEADER = 'X-Request-Id';

const MAX_PATH = 200;

/**
 * Identifica cada pedido y registra su resultado. El identificador vuelve en
 * X-Request-Id y figura en los errores del log, para poder relacionarlos.
 * No registra IP, parámetros ni cuerpos: pueden tener datos personales.
 */
export function logRequests({ json }: { json: boolean }) {
  const logger = new Logger('HTTP');

  return (request: Request, response: Response, next: NextFunction) => {
    const requestId = randomUUID();
    const start = performance.now();
    const { method } = request;
    const path = request.originalUrl.split('?')[0].slice(0, MAX_PATH);
    response.setHeader(REQUEST_ID_HEADER, requestId);

    response.once('close', () => {
      const status = response.statusCode;
      // El control periódico del hosting taparía a los demás pedidos.
      if (path.startsWith('/health') && status < 400) return;

      const durationMs = Math.round(performance.now() - start);
      const userId = (request.user as { userId?: string } | undefined)?.userId;
      const aborted = !response.writableFinished;
      logger.log(
        json
          ? { requestId, method, path, status, durationMs, userId, aborted }
          : `${method} ${path} ${status} ${durationMs} ms${aborted ? ' (cortado)' : ''}`,
      );
    });
    next();
  };
}
