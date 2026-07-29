import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { env, type Env } from './env.schema';

export const APP_CONFIG = Symbol('APP_CONFIG');

export type AppConfig = {
  readonly nodeEnv: Env['NODE_ENV'];
  readonly port: number;
  readonly appName: string;
  readonly database: {
    readonly host: string;
    readonly port: number;
    readonly username: string;
    readonly password: string;
    readonly database: string;
    readonly url: string;
    readonly ssl: boolean;
    readonly poolSize: number;
  };
  readonly redis: {
    readonly host: string;
    readonly port: number;
    readonly url: string;
  };
  readonly jwt: {
    readonly accessSecret: string;
    readonly refreshSecret: string;
    readonly accessTtlSeconds: number;
    readonly refreshTtlSeconds: number;
    readonly issuer: string;
    readonly audience: string;
  };
  readonly corsOrigins: readonly string[];
  readonly logLevel: Env['LOG_LEVEL'];
};

export function buildAppConfig(): AppConfig {
  return Object.freeze({
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    appName: env.APP_NAME,
    database: Object.freeze({
      host: env.DATABASE_HOST,
      port: env.DATABASE_PORT,
      username: env.DATABASE_USER,
      password: env.DATABASE_PASSWORD,
      database: env.DATABASE_NAME,
      url: env.DATABASE_URL,
      ssl: env.DATABASE_SSL,
      poolSize: env.DATABASE_POOL_SIZE,
    }),
    redis: Object.freeze({
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      url: env.REDIS_URL,
    }),
    jwt: Object.freeze({
      accessSecret: env.JWT_ACCESS_SECRET,
      refreshSecret: env.JWT_REFRESH_SECRET,
      accessTtlSeconds: env.JWT_ACCESS_TTL_SECONDS,
      refreshTtlSeconds: env.JWT_REFRESH_TTL_SECONDS,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    }),
    corsOrigins: Object.freeze([...env.CORS_ORIGINS]),
    logLevel: env.LOG_LEVEL,
  });
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: false,
      validate: () => env,
    }),
  ],
  providers: [
    {
      provide: APP_CONFIG,
      useFactory: (): AppConfig => buildAppConfig(),
    },
  ],
  exports: [APP_CONFIG],
})
export class AppConfigModule {}
