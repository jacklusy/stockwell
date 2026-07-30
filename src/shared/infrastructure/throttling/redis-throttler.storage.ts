import type { ThrottlerStorage } from '@nestjs/throttler';
import type Redis from 'ioredis';

type ThrottleHit = Awaited<ReturnType<ThrottlerStorage['increment']>>;

/**
 * Redis-backed fixed-window counter so rate limits hold across ECS instances.
 */
export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly redis: Redis) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottleHit> {
    const redisKey = `throttler:${throttlerName}:${key}`;
    const blockKey = `${redisKey}:block`;

    const blockTtlMs = await this.redis.pttl(blockKey);
    if (blockTtlMs > 0) {
      const hitsRaw = await this.redis.get(redisKey);
      const hits = hitsRaw === null ? limit + 1 : Number(hitsRaw);
      const keyTtlMs = await this.redis.pttl(redisKey);
      return {
        totalHits: hits,
        timeToExpire: Math.max(0, Math.ceil(keyTtlMs / 1000)),
        isBlocked: true,
        timeToBlockExpire: Math.ceil(blockTtlMs / 1000),
      };
    }

    const hits = await this.redis.incr(redisKey);
    if (hits === 1) {
      await this.redis.pexpire(redisKey, ttl);
    }

    const keyTtlMs = await this.redis.pttl(redisKey);
    const isBlocked = hits > limit;

    if (isBlocked && blockDuration > 0) {
      await this.redis.set(blockKey, '1', 'PX', blockDuration);
    }

    return {
      totalHits: hits,
      timeToExpire: Math.max(0, Math.ceil(keyTtlMs / 1000)),
      isBlocked,
      timeToBlockExpire: isBlocked ? Math.ceil(blockDuration / 1000) : 0,
    };
  }
}
