import {
  ConcurrencyConflictError,
  IdempotencyKeyReuseError,
} from '@/shared/application/errors/application-error';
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

describe('Inventory core domain (integration)', () => {
  let adjust: AdjustStockUseCase;
  let tenants: TypeOrmTenantRepository;
  let users: TypeOrmUserRepository;
  let products: TypeOrmProductRepository;
  let warehouses: TypeOrmWarehouseRepository;
  let locations: TypeOrmLocationRepository;
  let balances: TypeOrmStockBalanceRepository;
  let movements: TypeOrmStockMovementRepository;

  const now = new Date('2026-07-29T12:00:00.000Z');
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
    movements = new TypeOrmStockMovementRepository(ds.getRepository(StockMovementOrmEntity));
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
  }, 120_000);

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    const ds = await startTestDatabase();
    await truncateAll(ds);
  });

  async function seedCatalogue(): Promise<{
    tenantId: string;
    userId: string;
    productId: string;
    locationId: string;
  }> {
    const tenant = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a1',
      name: 'Acme',
      slug: 'acme',
      now,
    });
    const user = User.create({
      id: '01900000-0000-7000-8000-0000000000b1',
      email: 'ops@acme.test',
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
    const product = Product.create({
      id: '01900000-0000-7000-8000-0000000000f1',
      tenantId: tenant.id,
      sku: 'SKU-1',
      name: 'Widget',
      unitOfMeasure: 'EACH',
      reorderPoint: null,
      now,
    });

    await tenants.save(tenant);
    await users.save(user);
    await warehouses.save(tenant.id, warehouse);
    await locations.save(tenant.id, location);
    await products.save(tenant.id, product);

    return {
      tenantId: tenant.id,
      userId: user.id,
      productId: product.id,
      locationId: location.id,
    };
  }

  it('rejects a negative on-hand quantity at the database', async () => {
    const seeded = await seedCatalogue();
    const ds = await startTestDatabase();

    await expect(
      ds.query(
        `INSERT INTO stock_balances
          (id, tenant_id, product_id, location_id, on_hand_quantity, reserved_quantity, version)
         VALUES ($1, $2, $3, $4, -1, 0, 1)`,
        [
          '01900000-0000-7000-8000-000000000111',
          seeded.tenantId,
          seeded.productId,
          seeded.locationId,
        ],
      ),
    ).rejects.toThrow();
  });

  it('rejects UPDATE and DELETE on stock_movements', async () => {
    const seeded = await seedCatalogue();
    const ds = await startTestDatabase();
    const movementId = '01900000-0000-7000-8000-000000000121';

    await ds.query(
      `INSERT INTO stock_balances
        (id, tenant_id, product_id, location_id, on_hand_quantity, reserved_quantity, version)
       VALUES ($1, $2, $3, $4, 5, 0, 1)`,
      [
        '01900000-0000-7000-8000-000000000122',
        seeded.tenantId,
        seeded.productId,
        seeded.locationId,
      ],
    );
    await ds.query(
      `INSERT INTO stock_movements
        (id, tenant_id, product_id, location_id, type, quantity_delta, resulting_quantity, reason)
       VALUES ($1, $2, $3, $4, 'RECEIPT', 5, 5, NULL)`,
      [movementId, seeded.tenantId, seeded.productId, seeded.locationId],
    );

    await expect(
      ds.query(`UPDATE stock_movements SET reason = 'x' WHERE id = $1`, [movementId]),
    ).rejects.toThrow(/append-only/);
    await expect(ds.query(`DELETE FROM stock_movements WHERE id = $1`, [movementId])).rejects.toThrow(
      /append-only/,
    );
  });

  it('adjusts stock and is idempotent for the same key and body', async () => {
    const seeded = await seedCatalogue();

    const first = await adjust.execute({
      tenantId: seeded.tenantId,
      userId: seeded.userId,
      productId: seeded.productId,
      locationId: seeded.locationId,
      targetOnHand: 10,
      reason: 'initial count',
      idempotencyKey: 'key-1',
    });

    const replay = await adjust.execute({
      tenantId: seeded.tenantId,
      userId: seeded.userId,
      productId: seeded.productId,
      locationId: seeded.locationId,
      targetOnHand: 10,
      reason: 'initial count',
      idempotencyKey: 'key-1',
    });

    expect(replay).toEqual(first);
    expect(await movements.countByTenant(asTenantId(seeded.tenantId))).toBe(1);
  });

  it('rejects the same idempotency key with a different body', async () => {
    const seeded = await seedCatalogue();

    await adjust.execute({
      tenantId: seeded.tenantId,
      userId: seeded.userId,
      productId: seeded.productId,
      locationId: seeded.locationId,
      targetOnHand: 10,
      reason: 'initial count',
      idempotencyKey: 'key-2',
    });

    await expect(
      adjust.execute({
        tenantId: seeded.tenantId,
        userId: seeded.userId,
        productId: seeded.productId,
        locationId: seeded.locationId,
        targetOnHand: 11,
        reason: 'initial count',
        idempotencyKey: 'key-2',
      }),
    ).rejects.toBeInstanceOf(IdempotencyKeyReuseError);
  });

  it('surfaces optimistic lock conflicts as ConcurrencyConflictError', async () => {
    const seeded = await seedCatalogue();
    const tenantId = asTenantId(seeded.tenantId);
    const productId = asProductId(seeded.productId);
    const locationId = asLocationId(seeded.locationId);

    await adjust.execute({
      tenantId: seeded.tenantId,
      userId: seeded.userId,
      productId: seeded.productId,
      locationId: seeded.locationId,
      targetOnHand: 5,
      reason: 'seed',
      idempotencyKey: 'key-seed',
    });

    const stale = await balances.findByProductAndLocation(tenantId, productId, locationId);
    expect(stale).not.toBeNull();
    if (!stale) {
      return;
    }

    const expectedVersion = stale.version;
    stale.adjust(Quantity.of(99), 'stale writer', now);

    await adjust.execute({
      tenantId: seeded.tenantId,
      userId: seeded.userId,
      productId: seeded.productId,
      locationId: seeded.locationId,
      targetOnHand: 8,
      reason: 'concurrent winner',
      idempotencyKey: 'key-win',
    });

    await expect(balances.save(tenantId, stale, expectedVersion)).rejects.toBeInstanceOf(
      ConcurrencyConflictError,
    );
  });
});
