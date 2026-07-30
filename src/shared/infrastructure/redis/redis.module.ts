import { Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import Redis from 'ioredis';

import { APP_CONFIG, AppConfigModule, type AppConfig } from '@/config/env';

import { REDIS_CLIENT } from './redis.constants';

@Injectable()
class RedisConnection implements OnApplicationShutdown {
  readonly client: Redis;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.client = new Redis(config.redis.url, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: false,
    });
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.client.status === 'end') {
      return;
    }
    await this.client.quit();
  }
}

@Global()
@Module({
  imports: [AppConfigModule],
  providers: [
    RedisConnection,
    {
      provide: REDIS_CLIENT,
      inject: [RedisConnection],
      useFactory: (connection: RedisConnection): Redis => connection.client,
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
