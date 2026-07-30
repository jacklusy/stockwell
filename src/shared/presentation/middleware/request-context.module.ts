import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';

import { RequestContextMiddleware } from './request-context.middleware';

/**
 * Registered before LoggerModule so AsyncLocalStorage is open when pino logs.
 */
@Module({})
export class RequestContextModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
