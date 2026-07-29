import { MiddlewareConsumer, Module, NestModule, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';

import { GlobalExceptionFilter } from '@/shared/presentation/filters/global-exception.filter';
import { RequestContextMiddleware } from '@/shared/presentation/middleware/request-context.middleware';
import { SharedModule } from '@/shared/shared.module';

import { APP_CONFIG, AppConfigModule, type AppConfig } from '@/config/env';

import { CatalogueModule } from '@/modules/catalogue/catalogue.module';
import { IdentityModule } from '@/modules/identity/identity.module';
import { InventoryModule } from '@/modules/inventory/inventory.module';
import { WarehousingModule } from '@/modules/warehousing/warehousing.module';

import { HealthController } from './health.controller';

@Module({
  imports: [
    AppConfigModule,
    TypeOrmModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        type: 'postgres' as const,
        url: config.database.url,
        ssl: config.database.ssl ? { rejectUnauthorized: true } : false,
        autoLoadEntities: true,
        synchronize: false,
        logging: config.nodeEnv === 'development',
        extra: {
          max: config.database.poolSize,
        },
      }),
    }),
    SharedModule,
    IdentityModule,
    CatalogueModule,
    WarehousingModule,
    InventoryModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
