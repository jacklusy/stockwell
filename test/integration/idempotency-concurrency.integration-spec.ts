import type { Clock, IdGenerator, TransactionManager } from '@/shared/application';
import { ConflictError } from '@/shared/application/errors/application-error';
import { asTenantId } from '@/shared/domain/branded-ids';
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

describe('Idempotency concurrency (C-07)', () => {
  let adjust: AdjustStockUseCase;
  let tenants: TypeOrmTenantRepository;
  let users: TypeOrmUserRepository;
  let products: TypeOrmProductRepository;
  let warehouses: TypeOrmWarehouseRepository;
  let locations: TypeOrmLocationRepository;
  let balances: TypeOrmStockBalanceRepository;
  let movements: TypeOrmStockMovementRepository;
  let tx: TransactionManager;
  let idempotencyKeys: TypeOrmIdempotencyKeyRepository;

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
    movements = new TypeOrmStockMovementRepository(ds.getRepository(StockMovementOrmEntity));
    idempotencyKeys = new TypeOrmIdempotencyKeyRepository(
      ds.getRepository(IdempotencyKeyOrmEntity),
    );
    tx = new TypeOrmTransactionManager(ds);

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

  it('surfaces concurrent same-key claims as acquired + in_progress → ConflictError', async () => {
    const tenant = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a1',
      name: 'Acme',
      slug: 'acme-idem',
      now,
    });
    const user = User.create({
      id: '01900000-0000-7000-8000-0000000000b1',
      email: 'ops@acme-idem.test',
      passwordHash: 'hash',
      fullName: 'Ops',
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
    const product = Product.create({
      id: '01900000-0000-7000-8000-0000000000f1',
      tenantId: tenant.id,
      sku: 'SKU-I1',
      name: 'Idem Widget',
      unitOfMeasure: 'EACH',
      now,
    });

    await tenants.save(tenant);
    await users.save(user);
    await warehouses.save(tenant.id, warehouse);
    await locations.save(tenant.id, location);
    await products.save(tenant.id, product);

    const claimParams = {
      key: 'concurrent-key',
      endpoint: 'POST /inventory/adjust',
      requestHash: 'hash-a',
      expiresAt: new Date(now.getTime() + 60_000),
      createdAt: now,
    };

    // Hold one claim open so the peer observes IN_PROGRESS under FOR UPDATE.
    let release!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });

    const held = tx.runInTransaction(async () => {
      const claim = await idempotencyKeys.claim(asTenantId(tenant.id), {
        id: ids.generate(),
        ...claimParams,
      });
      await hold;
      return claim.kind;
    });

    await new Promise((r) => setTimeout(r, 100));

    const peerPromise = tx.runInTransaction(async () =>
      idempotencyKeys.claim(asTenantId(tenant.id), {
        id: ids.generate(),
        ...claimParams,
      }),
    );

    await new Promise((r) => setTimeout(r, 100));
    release();

    const [heldKind, peer] = await Promise.all([held, peerPromise]);
    expect(heldKind).toBe('acquired');
    expect(peer.kind).toBe('in_progress');

    await expect(
      adjust.execute({
        tenantId: tenant.id,
        userId: user.id,
        productId: product.id,
        locationId: location.id,
        targetOnHand: 1,
        reason: 'blocked by in-progress key',
        idempotencyKey: 'concurrent-key',
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
