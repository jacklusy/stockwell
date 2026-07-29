import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { SharedModule } from '@/shared/shared.module';

import { APP_CONFIG, AppConfigModule, type AppConfig } from '@/config/env';

import { IdentityModule } from '@/modules/identity/identity.module';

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
  ],
  controllers: [HealthController],
})
export class AppModule {}
