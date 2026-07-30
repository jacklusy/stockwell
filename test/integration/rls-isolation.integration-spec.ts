import type { Clock, IdGenerator, TransactionManager } from '@/shared/application';
import { UuidV7IdGenerator } from '@/shared/infrastructure/id/uuid-v7-id-generator';
import { TypeOrmTransactionManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import { Product } from '@/modules/catalogue/domain/entities/product.entity';
import { ProductOrmEntity } from '@/modules/catalogue/infrastructure/persistence/entities/product.orm-entity';
import { TypeOrmProductRepository } from '@/modules/catalogue/infrastructure/persistence/repositories/typeorm-product.repository';
import { Tenant } from '@/modules/identity/domain/entities/tenant.entity';
import { User } from '@/modules/identity/domain/entities/user.entity';
import { TenantOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { UserOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/user.orm-entity';
import { TypeOrmTenantRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-tenant.repository';
import { TypeOrmUserRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-user.repository';
import { AdjustStockUseCase } from '@/modules/inventory/application/use-cases/adjust-stock/adjust-stock.usecase';
import { IdempotencyKeyOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/idempotency-key.orm-entity';
import { StockBalanceOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-balance.orm-entity';
import { StockMovementOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-movement.orm-entity';
import { TypeOrmIdempotencyKeyRepository } from '@/modules/inventory/infrastructure/persistence/repositories/typeorm-idempotency-key.repository';
import { TypeOrmStockBalanceRepository } from '@/modules/inventory/infrastructure/persistence/repositories/typeorm-stock-balance.repository';
import { TypeOrmStockMovementRepository } from '@/modules/inventory/infrastructure/persistence/repositories/typeorm-stock-movement.repository';
import { Location } from '@/modules/warehousing/domain/entities/location.entity';
import { Warehouse } from '@/modules/warehousing/domain/entities/warehouse.entity';
import { LocationOrmEntity } from '@/modules/warehousing/infrastructure/persistence/entities/location.orm-entity';
import { WarehouseOrmEntity } from '@/modules/warehousing/infrastructure/persistence/entities/warehouse.orm-entity';
import { TypeOrmLocationRepository } from '@/modules/warehousing/infrastructure/persistence/repositories/typeorm-location.repository';
import { TypeOrmWarehouseRepository } from '@/modules/warehousing/infrastructure/persistence/repositories/typeorm-warehouse.repository';

import { startTestHarness, stopTestHarness, truncateAll } from '../setup/harness';

describe('RLS tenant isolation (I-08)', () => {
  let adjust: AdjustStockUseCase;
  let tenants: TypeOrmTenantRepository;
  let users: TypeOrmUserRepository;
  let products: TypeOrmProductRepository;
  let warehouses: TypeOrmWarehouseRepository;
  let locations: TypeOrmLocationRepository;

  const now = new Date('2026-07-29T12:00:00.000Z');
  const clock: Clock = { now: () => now };
  const ids: IdGenerator = new UuidV7IdGenerator();

  beforeAll(async () => {
    const { dataSource: ds } = await startTestHarness();
    tenants = new TypeOrmTenantRepository(ds.getRepository(TenantOrmEntity));
    users = new TypeOrmUserRepository(ds.getRepository(UserOrmEntity));
    products = new TypeOrmProductRepository(ds.getRepository(ProductOrmEntity));
    warehouses = new TypeOrmWarehouseRepository(ds.getRepository(WarehouseOrmEntity));
    locations = new TypeOrmLocationRepository(ds.getRepository(LocationOrmEntity));
    const balances = new TypeOrmStockBalanceRepository(ds.getRepository(StockBalanceOrmEntity));
    const movements = new TypeOrmStockMovementRepository(ds.getRepository(StockMovementOrmEntity));
    const idempotencyKeys = new TypeOrmIdempotencyKeyRepository(
      ds.getRepository(IdempotencyKeyOrmEntity),
    );
    const tx: TransactionManager = new TypeOrmTransactionManager(ds);

    adjust = new AdjustStockUseCase(
      products,
      locations,
      balances,
      movements,
      idempotencyKeys,
      tx,
      clock,
      ids,
    );
  }, 180_000);

  afterAll(async () => {
    await stopTestHarness();
  });

  beforeEach(async () => {
    const { dataSource: ds } = await startTestHarness();
    await truncateAll(ds);
  });

  it('hides stock_balances rows when app.tenant_id does not match', async () => {
    const { dataSource: ds } = await startTestHarness();

    // Superusers bypass RLS even with FORCE — use a constrained role for the proof.
    await ds.query(`
      DO $$ BEGIN
        CREATE ROLE stockwell_app NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE LOGIN PASSWORD 'app';
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await ds.query(`GRANT USAGE ON SCHEMA public TO stockwell_app`);
    await ds.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO stockwell_app`);
    await ds.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO stockwell_app`);

    async function seedTenant(slug: string, idSuffix: string): Promise<string> {
      const tenant = Tenant.create({
        id: `01900000-0000-7000-8000-0000000000${idSuffix}`,
        name: slug,
        slug,
        now,
      });
      const user = User.create({
        id: `01900000-0000-7000-8000-0000000001${idSuffix}`,
        email: `${slug}@rls.test`,
        passwordHash: 'hash',
        fullName: slug,
        now,
      });
      const warehouse = Warehouse.create({
        id: `01900000-0000-7000-8000-0000000002${idSuffix}`,
        tenantId: tenant.id,
        code: 'WH1',
        name: 'Main',
        now,
      });
      const location = Location.create({
        id: `01900000-0000-7000-8000-0000000003${idSuffix}`,
        tenantId: tenant.id,
        warehouseId: warehouse.id,
        code: 'A-01',
        now,
      });
      const product = Product.create({
        id: `01900000-0000-7000-8000-0000000004${idSuffix}`,
        tenantId: tenant.id,
        sku: `SKU-${slug}`,
        name: slug,
        unitOfMeasure: 'EACH',
        now,
      });

      await tenants.save(tenant);
      await users.save(user);
      await warehouses.save(tenant.id, warehouse);
      await locations.save(tenant.id, location);
      await products.save(tenant.id, product);
      await adjust.execute({
        tenantId: tenant.id,
        userId: user.id,
        productId: product.id,
        locationId: location.id,
        targetOnHand: 10,
        reason: 'rls seed',
        idempotencyKey: `rls-${slug}`,
      });
      return tenant.id;
    }

    const tenantA = await seedTenant('tenant-a', 'a1');
    const tenantB = await seedTenant('tenant-b', 'b1');

    await ds.query(`SET ROLE stockwell_app`);

    await ds.query(`SELECT set_config('app.tenant_id', $1, false)`, [tenantA]);
    const forA: Array<{ tenant_id: string }> = await ds.query(
      `SELECT tenant_id::text FROM stock_balances`,
    );
    expect(forA).toHaveLength(1);
    expect(forA[0]?.tenant_id).toBe(tenantA);

    await ds.query(`SELECT set_config('app.tenant_id', $1, false)`, [tenantB]);
    const forB: Array<{ tenant_id: string }> = await ds.query(
      `SELECT tenant_id::text FROM stock_balances`,
    );
    expect(forB).toHaveLength(1);
    expect(forB[0]?.tenant_id).toBe(tenantB);

    await ds.query(`SELECT set_config('app.tenant_id', '', false)`);
    const unset: unknown[] = await ds.query(`SELECT tenant_id FROM stock_balances`);
    expect(unset).toHaveLength(0);

    await ds.query(`RESET ROLE`);
  });
});
