import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { EnvironmentVariables, NodeEnv } from './config/env.validation';

async function bootstrap() {
  // En producción, un JSON por línea; en desarrollo, texto legible. Se define
  // al crear la aplicación para que incluya los errores de arranque.
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({
      json: process.env.NODE_ENV === (NodeEnv.PRODUCTION as string),
    }),
  });
  configureApp(app);

  const config =
    app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  await app.listen(config.get('PORT', { infer: true }));
}

bootstrap();
