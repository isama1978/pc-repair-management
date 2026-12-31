import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Express } from 'express';
import { I18nService } from 'nestjs-i18n';
import { ApiExceptionFilter } from './common/filters/api-exception.filter';
import { ValidationException } from './common/validation/validation.exception';

// Configuración HTTP compartida por main.ts y los tests e2e.
export function configureApp(app: INestApplication): void {
  app.enableCors();

  const server = app.getHttpAdapter().getInstance() as Express;
  server.set('trust proxy', app.get(ConfigService).get('TRUST_PROXY'));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new ValidationException(errors),
    }),
  );

  app.useGlobalFilters(new ApiExceptionFilter(app.get(I18nService)));
}
