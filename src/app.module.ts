import * as path from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AcceptLanguageResolver,
  HeaderResolver,
  I18nModule,
  QueryResolver,
} from 'nestjs-i18n';
import { buildDatabaseOptions } from './config/database.config';
import { validateEnv } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClientsModule } from './modules/clients/clients.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { OrdersModule } from './modules/orders/orders.module';
import { HealthController } from './shared/infrastructure/http/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      // ConfigModule ya cargó el archivo .env en process.env.
      useFactory: () => ({
        ...buildDatabaseOptions(validateEnv(process.env)),
        autoLoadEntities: true,
      }),
    }),
    DatabaseModule,
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: {
        path: path.join(__dirname, 'i18n'),
        watch: process.env.NODE_ENV === 'development',
      },
      resolvers: [
        new HeaderResolver(['x-custom-lang']),
        new QueryResolver(['lang', 'l']), // ?lang=es
        AcceptLanguageResolver,
      ],
    }),
    OrdersModule,
    AuthModule,
    ClientsModule,
    InventoryModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
