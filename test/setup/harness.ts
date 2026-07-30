import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer, type StartedRedisContainer } from '@testcontainers/redis';
import { DataSource } from 'typeorm';

import { ProductOrmEntity } from '@/modules/catalogue/infrastructure/persistence/entities/product.orm-entity';
import { MembershipOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/membership.orm-entity';
import { RefreshTokenOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/refresh-token.orm-entity';
import { TenantOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { UserOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/user.orm-entity';
import { IdempotencyKeyOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/idempotency-key.orm-entity';
import { LowStockAlertOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/low-stock-alert.orm-entity';
import { StockBalanceOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-balance.orm-entity';
import { StockMovementOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-movement.orm-entity';
import { StockReservationOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-reservation.orm-entity';
import { LocationOrmEntity } from '@/modules/warehousing/infrastructure/persistence/entities/location.orm-entity';
import { WarehouseOrmEntity } from '@/modules/warehousing/infrastructure/persistence/entities/warehouse.orm-entity';

export type TestHarness = {
  readonly dataSource: DataSource;
  readonly databaseUrl: string;
  readonly redisUrl: string;
};

let postgres: StartedPostgreSqlContainer | undefined;
let redis: StartedRedisContainer | undefined;
let dataSource: DataSource | undefined;
let harness: TestHarness | undefined;

/**
 * One Postgres + one Redis per suite run. Migrations applied once.
 * Safe to call from multiple beforeAll hooks — subsequent calls reuse the same containers.
 */
export async function startTestHarness(): Promise<TestHarness> {
  if (harness && dataSource?.isInitialized) {
    return harness;
  }

  postgres = await new PostgreSqlContainer('postgres:16-alpine').start();
  redis = await new RedisContainer('redis:7-alpine').start();

  const databaseUrl = postgres.getConnectionUri();
  const redisUrl = redis.getConnectionUrl();

  dataSource = new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [
      TenantOrmEntity,
      UserOrmEntity,
      MembershipOrmEntity,
      RefreshTokenOrmEntity,
      WarehouseOrmEntity,
      LocationOrmEntity,
      ProductOrmEntity,
      StockBalanceOrmEntity,
      StockMovementOrmEntity,
      IdempotencyKeyOrmEntity,
      StockReservationOrmEntity,
      LowStockAlertOrmEntity,
    ],
    migrations: ['src/database/migrations/*.{ts,js}'],
    synchronize: false,
    logging: false,
  });

  await dataSource.initialize();
  await dataSource.runMigrations();

  harness = { dataSource, databaseUrl, redisUrl };
  return harness;
}

export async function stopTestHarness(): Promise<void> {
  if (dataSource?.isInitialized) {
    await dataSource.destroy();
  }
  if (postgres) {
    await postgres.stop();
  }
  if (redis) {
    await redis.stop();
  }
  dataSource = undefined;
  postgres = undefined;
  redis = undefined;
  harness = undefined;
}

export async function truncateAll(ds: DataSource): Promise<void> {
  await ds.query(`
    TRUNCATE TABLE
      low_stock_alerts,
      stock_reservations,
      stock_movements,
      stock_balances,
      idempotency_keys,
      locations,
      warehouses,
      products,
      refresh_tokens,
      memberships,
      users,
      tenants
    RESTART IDENTITY CASCADE
  `);
}

/** @deprecated Prefer startTestHarness — kept so existing specs keep compiling during migration. */
export async function startTestDatabase(): Promise<DataSource> {
  const h = await startTestHarness();
  return h.dataSource;
}

/** @deprecated Prefer stopTestHarness */
export async function stopTestDatabase(): Promise<void> {
  await stopTestHarness();
}
