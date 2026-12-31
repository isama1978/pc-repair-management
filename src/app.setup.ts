import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Express } from 'express';
import helmet from 'helmet';
import { I18nService } from 'nestjs-i18n';
import { EnvironmentVariables, NodeEnv } from './config/env.validation';
import { setupDocs } from './shared/infrastructure/http/docs/setup-docs';
import { ApiExceptionFilter } from './shared/infrastructure/http/filters/api-exception.filter';
import { checkTrustProxy } from './shared/infrastructure/http/proxy-check';
import {
  logRequests,
  REQUEST_ID_HEADER,
} from './shared/infrastructure/http/request-log';
import { ValidationException } from './shared/infrastructure/http/validation/validation.exception';

// Configuración HTTP compartida por main.ts y los tests e2e.
export function configureApp(app: INestApplication): void {
  const config =
    app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  const isProduction =
    config.get('NODE_ENV', { infer: true }) === NodeEnv.PRODUCTION;

  app.use(logRequests({ json: isProduction }));
  app.use(
    helmet({
      // Sin esto, el navegador pediría /docs por HTTPS también en local.
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    }),
  );

  const origins = config.get('CORS_ORIGINS', { infer: true });
  app.enableCors({
    origin: origins === '*' ? '*' : origins.split(',').map((o) => o.trim()),
    exposedHeaders: [REQUEST_ID_HEADER],
  });
  if (isProduction && origins === '*') {
    new Logger('CORS').warn(
      'Cualquier sitio puede usar la API: definí CORS_ORIGINS con el del frontend',
    );
  }

  const server = app.getHttpAdapter().getInstance() as Express;
  const trustProxy = config.get('TRUST_PROXY', { infer: true });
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
