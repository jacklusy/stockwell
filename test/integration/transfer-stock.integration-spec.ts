import type { Clock, IdGenerator, TransactionManager } from '@/shared/application';
import { asLocationId, asProductId, asTenantId } from '@/shared/domain/branded-ids';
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
import { TransferStockUseCase } from '@/modules/inventory/application/use-cases/transfer-stock/transfer-stock.usecase';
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

import { startTestDatabase, stopTestDatabase, truncateAll } from '../setup/postgres';

describe('Transfer stock (integration)', () => {
  let transfer: TransferStockUseCase;
  let adjust: AdjustStockUseCase;
  let tenants: TypeOrmTenantRepository;
  let users: TypeOrmUserRepository;
  let products: TypeOrmProductRepository;
  let warehouses: TypeOrmWarehouseRepository;
  let locations: TypeOrmLocationRepository;
  let balances: TypeOrmStockBalanceRepository;
  let tx: TransactionManager;

  const now = new Date('2026-07-29T15:00:00.000Z');
  const clock: Clock = { now: () => now };
  const ids: IdGenerator = new UuidV7IdGenerator();

  beforeAll(async () => {
    const ds = await startTestDatabase();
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
    tx = new TypeOrmTransactionManager(ds);

    transfer = new TransferStockUseCase(
      products,
      locations,
      balances,
      movements,
      idempotencyKeys,
      tx,
      clock,
      ids,
    );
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
  }, 120_000);

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    const ds = await startTestDatabase();
    await truncateAll(ds);
  });

  async function seedTwoLocations(): Promise<{
    tenantId: string;
    userId: string;
    productId: string;
    fromLocationId: string;
    toLocationId: string;
  }> {
    const tenant = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a1',
      name: 'Acme',
      slug: 'acme-xfer',
      now,
    });
    const user = User.create({
      id: '01900000-0000-7000-8000-0000000000b1',
      email: 'ops@acme-xfer.test',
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
    const fromLocation = Location.create({
      id: '01900000-0000-7000-8000-0000000000e1',
      tenantId: tenant.id,
      warehouseId: warehouse.id,
      code: 'A-01',
      now,
    });
    const toLocation = Location.create({
      id: '01900000-0000-7000-8000-0000000000e2',
      tenantId: tenant.id,
      warehouseId: warehouse.id,
      code: 'B-01',
      now,
    });
    const product = Product.create({
      id: '01900000-0000-7000-8000-0000000000f1',
      tenantId: tenant.id,
      sku: 'SKU-X',
      name: 'Widget',
      unitOfMeasure: 'EACH',
      reorderPoint: null,
      now,
    });

    await tenants.save(tenant);
    await users.save(user);
    await warehouses.save(tenant.id, warehouse);
    await locations.save(tenant.id, fromLocation);
    await locations.save(tenant.id, toLocation);
    await products.save(tenant.id, product);

    await adjust.execute({
      tenantId: tenant.id,
      userId: user.id,
      productId: product.id,
      locationId: fromLocation.id,
      targetOnHand: 20,
      reason: 'seed source',
      idempotencyKey: `seed-from-${ids.generate()}`,
    });
    await adjust.execute({
      tenantId: tenant.id,
      userId: user.id,
      productId: product.id,
      locationId: toLocation.id,
      targetOnHand: 20,
      reason: 'seed dest',
      idempotencyKey: `seed-to-${ids.generate()}`,
    });

    return {
      tenantId: tenant.id,
      userId: user.id,
      productId: product.id,
      fromLocationId: fromLocation.id,
      toLocationId: toLocation.id,
    };
  }

  it('transfers quantity atomically between locations', async () => {
    const seeded = await seedTwoLocations();

    const result = await transfer.execute({
      tenantId: seeded.tenantId,
      userId: seeded.userId,
      productId: seeded.productId,
      fromLocationId: seeded.fromLocationId,
      toLocationId: seeded.toLocationId,
      quantity: 7,
      idempotencyKey: 'xfer-1',
    });

    expect(result.fromOnHand).toBe(13);
    expect(result.toOnHand).toBe(27);

    const tenantId = asTenantId(seeded.tenantId);
    const from = await balances.findByProductAndLocation(
      tenantId,
      asProductId(seeded.productId),
      asLocationId(seeded.fromLocationId),
    );
    const to = await balances.findByProductAndLocation(
      tenantId,
      asProductId(seeded.productId),
      asLocationId(seeded.toLocationId),
    );
    expect(from?.onHand.value).toBe(13);
    expect(to?.onHand.value).toBe(27);
  });

  it('does not deadlock under simultaneous opposite transfers', async () => {
    const seeded = await seedTwoLocations();

    const runs = Array.from({ length: 20 }, (_, index) => {
      const forward = index % 2 === 0;
      return transfer.execute({
        tenantId: seeded.tenantId,
        userId: seeded.userId,
        productId: seeded.productId,
        fromLocationId: forward ? seeded.fromLocationId : seeded.toLocationId,
        toLocationId: forward ? seeded.toLocationId : seeded.fromLocationId,
        quantity: 1,
        idempotencyKey: `opp-${index}`,
      });
    });

    await expect(Promise.all(runs)).resolves.toHaveLength(20);

    const tenantId = asTenantId(seeded.tenantId);
    const from = await balances.findByProductAndLocation(
      tenantId,
      asProductId(seeded.productId),
      asLocationId(seeded.fromLocationId),
    );
    const to = await balances.findByProductAndLocation(
      tenantId,
      asProductId(seeded.productId),
      asLocationId(seeded.toLocationId),
    );
    expect((from?.onHand.value ?? 0) + (to?.onHand.value ?? 0)).toBe(40);
  }, 60_000);

  it('rolls back both balances when the transaction fails mid-transfer', async () => {
    const seeded = await seedTwoLocations();
    const tenantId = asTenantId(seeded.tenantId);
    const productId = asProductId(seeded.productId);
    const fromId = asLocationId(seeded.fromLocationId);
    const toId = asLocationId(seeded.toLocationId);

    await expect(
      tx.runInTransaction(async () => {
        const from = await balances.findByProductAndLocation(tenantId, productId, fromId);
        const to = await balances.findByProductAndLocation(tenantId, productId, toId);
        if (!from || !to) {
          throw new Error('missing balances');
        }
        const expectedFrom = from.version;
        const ordered = from.id < to.id ? [from.id, to.id] : [to.id, from.id];
        const locked = await balances.lockByIdsOrdered(tenantId, ordered);
        const lockedFrom = locked.find((item) => item.id === from.id);
        if (!lockedFrom) {
          throw new Error('missing locked source');
        }
        lockedFrom.transferOut(Quantity.of(5), now);
        await balances.save(tenantId, lockedFrom, expectedFrom);
        throw new Error('forced failure after partial transfer');
      }),
    ).rejects.toThrow(/forced failure/);

    const from = await balances.findByProductAndLocation(tenantId, productId, fromId);
    const to = await balances.findByProductAndLocation(tenantId, productId, toId);
    expect(from?.onHand.value).toBe(20);
    expect(to?.onHand.value).toBe(20);
  });
});
