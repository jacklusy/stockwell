import 'reflect-metadata';

import { join } from 'node:path';

import { DataSource } from 'typeorm';

import { env } from '../config/env.schema';
import { ProductOrmEntity } from '../modules/catalogue/infrastructure/persistence/entities/product.orm-entity';
import { MembershipOrmEntity } from '../modules/identity/infrastructure/persistence/entities/membership.orm-entity';
import { RefreshTokenOrmEntity } from '../modules/identity/infrastructure/persistence/entities/refresh-token.orm-entity';
import { TenantOrmEntity } from '../modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { UserOrmEntity } from '../modules/identity/infrastructure/persistence/entities/user.orm-entity';
import { IdempotencyKeyOrmEntity } from '../modules/inventory/infrastructure/persistence/entities/idempotency-key.orm-entity';
import { LowStockAlertOrmEntity } from '../modules/inventory/infrastructure/persistence/entities/low-stock-alert.orm-entity';
import { StockBalanceOrmEntity } from '../modules/inventory/infrastructure/persistence/entities/stock-balance.orm-entity';
import { StockMovementOrmEntity } from '../modules/inventory/infrastructure/persistence/entities/stock-movement.orm-entity';
import { StockReservationOrmEntity } from '../modules/inventory/infrastructure/persistence/entities/stock-reservation.orm-entity';
import { LocationOrmEntity } from '../modules/warehousing/infrastructure/persistence/entities/location.orm-entity';
import { WarehouseOrmEntity } from '../modules/warehousing/infrastructure/persistence/entities/warehouse.orm-entity';

/**
 * TypeORM CLI data source. synchronize is permanently false —
 * schema changes go through migrations only.
 * Migrations glob is relative to this file so it works from `src/` (dev) and `dist/` (prod).
 */
export default new DataSource({
  type: 'postgres',
  // Migrations need the table owner; the app runtime uses stockwell_app (DATABASE_URL) so RLS binds.
  url: env.DATABASE_OWNER_URL ?? env.DATABASE_URL,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: true } : false,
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
  migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
  synchronize: false,
  logging: env.NODE_ENV === 'development',
});
