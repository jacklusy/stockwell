import { randomUUID } from 'node:crypto';

import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { TerminusModule } from '@nestjs/terminus';
import { ThrottlerGuard, ThrottlerModule, minutes } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';

import { getRequestContext } from '@/shared/application/context/request-context';
import { RedisHealthIndicator } from '@/shared/infrastructure/health/redis.health';
import { REDIS_CLIENT } from '@/shared/infrastructure/redis/redis.constants';
import { RedisModule } from '@/shared/infrastructure/redis/redis.module';
import { RedisThrottlerStorage } from '@/shared/infrastructure/throttling/redis-throttler.storage';
import { GlobalExceptionFilter } from '@/shared/presentation/filters/global-exception.filter';
import { RequestContextModule } from '@/shared/presentation/middleware/request-context.module';
import { SharedModule } from '@/shared/shared.module';

import { APP_CONFIG, AppConfigModule, type AppConfig } from '@/config/env';
import { env } from '@/config/env.schema';

import { CatalogueModule } from '@/modules/catalogue/catalogue.module';
import { IdentityModule } from '@/modules/identity/identity.module';
import { InventoryModule } from '@/modules/inventory/inventory.module';
import { WarehousingModule } from '@/modules/warehousing/warehousing.module';

import { HealthController } from './health.controller';

import type Redis from 'ioredis';

@Module({
  imports: [
    AppConfigModule,
    RequestContextModule,
    LoggerModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => {
        const base = {
          level: config.logLevel,
          genReqId: (req: { headers: Record<string, string | string[] | undefined> }) => {
            const inbound = req.headers['x-correlation-id'];
            if (typeof inbound === 'string' && inbound.trim().length > 0) {
              return inbound.trim();
            }
            return getRequestContext()?.correlationId ?? randomUUID();
          },
          redact: {
            paths: [
              'req.headers.authorization',
              'req.body.password',
              'req.body.email',
              'req.body.refreshToken',
              'req.body.accessToken',
              'password',
              'passwordHash',
              'email',
              'refreshToken',
              'accessToken',
              '*.password',
              '*.email',
              '*.refreshToken',
              '*.accessToken',
            ],
            censor: '[Redacted]',
          },
          mixin: () => {
            const ctx = getRequestContext();
            return {
              correlationId: ctx?.correlationId ?? null,
              tenantId: ctx?.tenantId ?? null,
              userId: ctx?.userId ?? null,
            };
          },
          customProps: () => {
            const ctx = getRequestContext();
            return {
              correlationId: ctx?.correlationId ?? null,
              tenantId: ctx?.tenantId ?? null,
              userId: ctx?.userId ?? null,
            };
          },
        };

        return {
          pinoHttp:
            config.nodeEnv === 'development'
              ? {
                  ...base,
                  transport: {
                    target: 'pino-pretty',
                    options: { singleLine: true, colorize: true },
                  },
                }
              : base,
        };
      },
    }),
    RedisModule,
    ThrottlerModule.forRootAsync({
      imports: [AppConfigModule, RedisModule],
      inject: [APP_CONFIG, REDIS_CLIENT],
      useFactory: (config: AppConfig, redis: Redis) => ({
        throttlers: [{ name: 'default', ttl: minutes(1), limit: 60 }],
        // Shared ioredis client constructed from APP_CONFIG.redis in RedisModule.
        storage: new RedisThrottlerStorage(redis),
        errorMessage: `Too many requests for ${config.appName}`,
      }),
    }),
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
    TerminusModule,
    SharedModule,
    IdentityModule,
    CatalogueModule,
    WarehousingModule,
    InventoryModule,
  ],
  controllers: [HealthController],
  providers: [
    RedisHealthIndicator,
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    // E2E boots many auth registrations; keep ThrottlerGuard for non-test runtimes only.
    ...(env.NODE_ENV === 'test'
      ? []
      : [
          {
            provide: APP_GUARD,
            useClass: ThrottlerGuard,
          },
        ]),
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
export class AppModule {}
