import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Clock, IdGenerator, TransactionManager } from '@/shared/application';
import { ConcurrencyConflictError } from '@/shared/application/errors/application-error';
import { asLocationId, asProductId, asTenantId } from '@/shared/domain/branded-ids';
import { UuidV7IdGenerator } from '@/shared/infrastructure/id/uuid-v7-id-generator';
import { TypeOrmTransactionManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import { ProductOrmEntity } from '@/modules/catalogue/infrastructure/persistence/entities/product.orm-entity';
import { TypeOrmProductRepository } from '@/modules/catalogue/infrastructure/persistence/repositories/typeorm-product.repository';
import { Tenant } from '@/modules/identity/domain/entities/tenant.entity';
import { User } from '@/modules/identity/domain/entities/user.entity';
import { TenantOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { UserOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/user.orm-entity';
import { TypeOrmTenantRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-tenant.repository';
import { TypeOrmUserRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-user.repository';
import { AdjustStockUseCase } from '@/modules/inventory/application/use-cases/adjust-stock/adjust-stock.usecase';
import { StockBalance } from '@/modules/inventory/domain/entities/stock-balance.entity';
import { Quantity } from '@/modules/inventory/domain/value-objects/quantity.vo';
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

import { buildProduct } from '../factories';
import { startTestHarness, stopTestHarness, truncateAll } from '../setup/harness';

const PARALLEL = 50;
const STARTING_ON_HAND = 100;
const TARGET_ON_HAND = 99;

/**
 * P-02 — highest-value proof in the backlog.
 *
 * Absolute AdjustStockUseCase calls that finish after the winner tend to no-op
 * (delta 0) rather than conflict. The optimistic-lock race is therefore exercised
 * at the repository boundary: 50 writers share one expectedVersion from a single
 * snapshot — exactly one UPDATE succeeds, losers throw ConcurrencyConflictError.
 */
describe('Concurrency — parallel stock adjusts (P-02)', () => {
  let adjust: AdjustStockUseCase;
  let tenants: TypeOrmTenantRepository;
  let users: TypeOrmUserRepository;
  let products: TypeOrmProductRepository;
  let warehouses: TypeOrmWarehouseRepository;
  let locations: TypeOrmLocationRepository;
  let balances: TypeOrmStockBalanceRepository;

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
    balances = new TypeOrmStockBalanceRepository(ds.getRepository(StockBalanceOrmEntity));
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

  it('keeps exactly one winner among 50 parallel adjusts; losers are 409; final qty is exact', async () => {
    const tenant = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a1',
      name: 'Acme',
      slug: 'acme-concurrency',
      now,
    });
    const user = User.create({
      id: '01900000-0000-7000-8000-0000000000b1',
      email: 'ops@acme-concurrency.test',
      passwordHash: 'hash',
      fullName: 'Ops User',
      now,
    });
    const warehouse = Warehouse.create({
      id: '01900000-0000-7000-8000-0000000000d1',
      tenantId: tenant.id,
      code: 'WH1',
      name: 'Main',
      now,
    });
    const location = Location.create({
      id: '01900000-0000-7000-8000-0000000000e1',
      tenantId: tenant.id,
      warehouseId: warehouse.id,
      code: 'A-01',
      now,
    });
    const product = buildProduct({
      id: '01900000-0000-7000-8000-0000000000f1',
      tenantId: tenant.id,
      sku: 'SKU-CONC-001',
      name: 'Concurrency Widget',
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
      targetOnHand: STARTING_ON_HAND,
      reason: 'Seed baseline for concurrency suite',
      idempotencyKey: 'conc-seed-baseline',
    });

    const snapshot = await balances.findByProductAndLocation(
      asTenantId(tenant.id),
      asProductId(product.id),
      asLocationId(location.id),
    );
    expect(snapshot).not.toBeNull();
    if (!snapshot) {
      return;
    }

    const expectedVersion = snapshot.version;

    const results = await Promise.all(
      Array.from({ length: PARALLEL }, (_, i) => {
        const contender = StockBalance.reconstitute({
          id: snapshot.id,
          tenantId: snapshot.tenantId,
          productId: snapshot.productId,
          locationId: snapshot.locationId,
          onHandQuantity: snapshot.onHand.value,
          reservedQuantity: snapshot.reserved.value,
          version: snapshot.version,
          createdAt: snapshot.createdAt,
          updatedAt: snapshot.updatedAt,
        });
        contender.adjust(Quantity.of(TARGET_ON_HAND), `Parallel cycle count attempt ${i}`, now);

        return balances
          .save(asTenantId(tenant.id), contender, expectedVersion)
          .then(() => ({ ok: true as const }))
          .catch((error: unknown) => ({ ok: false as const, error }));
      }),
    );

    const successes = results.filter((r) => r.ok);
    const conflicts = results.filter(
      (r) => !r.ok && r.error instanceof ConcurrencyConflictError,
    );
    const otherFailures = results.filter(
      (r) => !r.ok && !(r.error instanceof ConcurrencyConflictError),
    );

    expect(otherFailures).toHaveLength(0);
    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(PARALLEL - 1);

    const final = await balances.findByProductAndLocation(
      asTenantId(tenant.id),
      asProductId(product.id),
      asLocationId(location.id),
    );

    expect(final).not.toBeNull();
    if (!final) {
      return;
    }

    expect(final.onHand.value).toBe(TARGET_ON_HAND);
    expect(final.onHand.value).toBeGreaterThanOrEqual(0);
    expect(final.version).toBe(expectedVersion + 1);

    const evidence = {
      suite: 'P-02 parallel adjusts',
      parallel: PARALLEL,
      startingOnHand: STARTING_ON_HAND,
      targetOnHand: TARGET_ON_HAND,
      successes: successes.length,
      conflicts409: conflicts.length,
      finalOnHand: final.onHand.value,
      finalVersion: final.version,
      neverNegative: final.onHand.value >= 0,
      capturedAt: new Date().toISOString(),
    };
    const outDir = join(process.cwd(), 'docs', 'proof');
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'concurrency-result.json'), `${JSON.stringify(evidence, null, 2)}\n`);
  });
});
