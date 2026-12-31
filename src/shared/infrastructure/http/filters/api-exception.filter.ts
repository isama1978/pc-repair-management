import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { I18nContext, I18nService } from 'nestjs-i18n';
import {
  DomainErrorType,
  DomainException,
} from '../../../domain/exceptions/domain.exception';
import { isInvalidDataError } from '../../persistence/postgres-errors';
import { ErrorResponse } from '../docs/error.response';
import { REQUEST_ID_HEADER } from '../request-log';
import {
  InvalidField,
  ValidationException,
} from '../validation/validation.exception';

interface ErrorInfo {
  statusCode: number;
  code: string;
  args?: Record<string, unknown>;
  fields?: InvalidField[];
}

const STATUS_BY_TYPE: Record<DomainErrorType, number> = {
  INVALID: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
};

const CODE_BY_STATUS: Record<number, string> = {
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'ROUTE_NOT_FOUND',
  413: 'PAYLOAD_TOO_LARGE',
  503: 'SERVICE_UNAVAILABLE',
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  constructor(private readonly i18n: I18nService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const lang = this.resolveLanguage(host, http.getRequest<Request>());
    const response = http.getResponse<Response>();
    const requestId = response.getHeader(REQUEST_ID_HEADER);
    const {
      statusCode,
      code,
      args,
      fields = [],
    } = this.describe(exception, requestId);

    const body: ErrorResponse = {
      statusCode,
      code,
      message: this.i18n.t(`errors.${code}`, { lang, args }),
      details: fields.map((field) => this.translateField(field, lang)),
      timestamp: new Date().toISOString(),
    };
    response.status(statusCode).json(body);
  }

  private describe(exception: unknown, requestId: unknown): ErrorInfo {
    if (exception instanceof ValidationException) {
      return {
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        fields: exception.fields,
      };
    }
    if (exception instanceof DomainException) {
      const { type, code, args } = exception;
      return { statusCode: STATUS_BY_TYPE[type], code, args };
    }
    if (isInvalidDataError(exception)) {
      // Un valor que pasó la validación pero no entra en su columna.
      this.logger.warn({ requestId, error: exception.message });
      return { statusCode: 400, code: 'INVALID_DATA' };
    }

    // Errores de Nest (sesión, rol, ruta) y de Express (cuerpo muy grande).
    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : (exception as { statusCode?: unknown } | null)?.statusCode;
    if (
      typeof statusCode === 'number' &&
      ((statusCode >= 400 && statusCode < 500) || statusCode in CODE_BY_STATUS)
    ) {
      return { statusCode, code: CODE_BY_STATUS[statusCode] ?? 'BAD_REQUEST' };
    }

    // Error interno: el detalle queda en el log y nunca se responde.
    const { message, stack } =
      exception instanceof Error ? exception : new Error(String(exception));
    this.logger.error({ requestId, error: message }, stack);
    return { statusCode: 500, code: 'INTERNAL_SERVER_ERROR' };
  }

  private translateField(
    { field, constraint, args, fallback }: InvalidField,
    lang?: string,
  ) {
    const key = `validation.${constraint}`;
    const message: string = this.i18n.t(key, { lang, args });
    return { field, message: message === key ? fallback : message };
  }

  private resolveLanguage(
    host: ArgumentsHost,
    request: Request,
  ): string | undefined {
    // Un JSON mal formado falla antes de que nestjs-i18n determine el idioma.
    return (
      I18nContext.current(host)?.lang ||
      request.acceptsLanguages(this.i18n.getSupportedLanguages()) ||
      undefined
    );
  }
}
