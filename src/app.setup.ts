import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Express } from 'express';
import { I18nService } from 'nestjs-i18n';
import { setupDocs } from './shared/infrastructure/http/docs/setup-docs';
import { ApiExceptionFilter } from './shared/infrastructure/http/filters/api-exception.filter';
import { checkTrustProxy } from './shared/infrastructure/http/proxy-check';
import { ValidationException } from './shared/infrastructure/http/validation/validation.exception';

// Configuración HTTP compartida por main.ts y los tests e2e.
export function configureApp(app: INestApplication): void {
  app.enableCors();

  const server = app.getHttpAdapter().getInstance() as Express;
  const trustProxy = app.get(ConfigService).getOrThrow<number>('TRUST_PROXY');
  server.set('trust proxy', trustProxy);
  app.use('/auth/login', checkTrustProxy(trustProxy));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new ValidationException(errors),
    }),
  );

  app.useGlobalFilters(new ApiExceptionFilter(app.get(I18nService)));

  setupDocs(app);
}
