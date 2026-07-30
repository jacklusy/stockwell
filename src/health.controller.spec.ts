import type { RedisHealthIndicator } from '@/shared/infrastructure/health/redis.health';

import { HealthController } from './health.controller';

import type { HealthCheckService, TypeOrmHealthIndicator } from '@nestjs/terminus';

describe('HealthController (R-06)', () => {
  const check = jest.fn();
  const dbPing = jest.fn();
  const redisPing = jest.fn();

  const health = { check } as unknown as HealthCheckService;
  const db = { pingCheck: dbPing } as unknown as TypeOrmHealthIndicator;
  const redis = { pingCheck: redisPing } as unknown as RedisHealthIndicator;

  const controller = new HealthController(health, db, redis);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns ok from live without checking dependencies', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(check).not.toHaveBeenCalled();
    expect(dbPing).not.toHaveBeenCalled();
    expect(redisPing).not.toHaveBeenCalled();
  });

  it('delegates ready to DB and Redis indicators', async () => {
    let invokedIndicators = 0;
    check.mockImplementation((indicators: Array<() => unknown>) => {
      for (const indicator of indicators) {
        indicator();
        invokedIndicators += 1;
      }
      return Promise.resolve({ status: 'ok' });
    });

    await controller.ready();

    expect(check).toHaveBeenCalledTimes(1);
    expect(invokedIndicators).toBe(2);
    expect(dbPing).toHaveBeenCalledWith('database');
    expect(redisPing).toHaveBeenCalledWith('redis');
  });
});
