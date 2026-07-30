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
import { ConsumeReservationUseCase } from '@/modules/inventory/application/use-cases/consume-reservation/consume-reservation.usecase';
import { ReleaseReservationUseCase } from '@/modules/inventory/application/use-cases/release-reservation/release-reservation.usecase';
import { ReserveStockUseCase } from '@/modules/inventory/application/use-cases/reserve-stock/reserve-stock.usecase';
import { asReservationId } from '@/modules/inventory/domain/entities/stock-reservation.entity';
import { InsufficientStockError } from '@/modules/inventory/domain/errors/inventory.errors';
import { IdempotencyKeyOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/idempotency-key.orm-entity';
import { StockBalanceOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-balance.orm-entity';
import { StockMovementOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-movement.orm-entity';
import { StockReservationOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-reservation.orm-entity';
import { TypeOrmIdempotencyKeyRepository } from '@/modules/inventory/infrastructure/persistence/repositories/typeorm-idempotency-key.repository';
import { TypeOrmStockBalanceRepository } from '@/modules/inventory/infrastructure/persistence/repositories/typeorm-stock-balance.repository';
import { TypeOrmStockMovementRepository } from '@/modules/inventory/infrastructure/persistence/repositories/typeorm-stock-movement.repository';
import { TypeOrmStockReservationRepository } from '@/modules/inventory/infrastructure/persistence/repositories/typeorm-stock-reservation.repository';
import { Location } from '@/modules/warehousing/domain/entities/location.entity';
import { Warehouse } from '@/modules/warehousing/domain/entities/warehouse.entity';
import { LocationOrmEntity } from '@/modules/warehousing/infrastructure/persistence/entities/location.orm-entity';
import { WarehouseOrmEntity } from '@/modules/warehousing/infrastructure/persistence/entities/warehouse.orm-entity';
import { TypeOrmLocationRepository } from '@/modules/warehousing/infrastructure/persistence/repositories/typeorm-location.repository';
import { TypeOrmWarehouseRepository } from '@/modules/warehousing/infrastructure/persistence/repositories/typeorm-warehouse.repository';

import { startTestHarness, stopTestHarness, truncateAll } from '../setup/harness';

describe('Stock reservations (integration)', () => {
  let adjust: AdjustStockUseCase;
  let reserve: ReserveStockUseCase;
  let release: ReleaseReservationUseCase;
  let consume: ConsumeReservationUseCase;
  let tenants: TypeOrmTenantRepository;
  let users: TypeOrmUserRepository;
  let products: TypeOrmProductRepository;
  let warehouses: TypeOrmWarehouseRepository;
  let locations: TypeOrmLocationRepository;
  let balances: TypeOrmStockBalanceRepository;
  let reservations: TypeOrmStockReservationRepository;
  let movements: TypeOrmStockMovementRepository;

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
    reservations = new TypeOrmStockReservationRepository(
      ds.getRepository(StockReservationOrmEntity),
    );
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
    reserve = new ReserveStockUseCase(balances, reservations, tx, clock, ids);
    release = new ReleaseReservationUseCase(balances, reservations, tx, clock);
    consume = new ConsumeReservationUseCase(
      balances,
      reservations,
      movements,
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

  async function seedWithStock(onHand: number): Promise<{
    tenantId: string;
    productId: string;
    locationId: string;
    userId: string;
  }> {
    const tenant = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a1',
      name: 'Acme',
      slug: 'acme-reserve',
      now,
    });
    const user = User.create({
      id: '01900000-0000-7000-8000-0000000000b1',
      email: 'ops@acme-reserve.test',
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
      sku: 'SKU-R1',
      name: 'Reserved Widget',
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
      targetOnHand: onHand,
      reason: 'seed stock',
      idempotencyKey: `seed-${onHand}`,
    });

    return {
      tenantId: tenant.id,
      productId: product.id,
      locationId: location.id,
      userId: user.id,
    };
  }

  it('rejects reserving beyond available stock', async () => {
    const seeded = await seedWithStock(5);

    await expect(
      reserve.execute({
        tenantId: seeded.tenantId,
        productId: seeded.productId,
        locationId: seeded.locationId,
        quantity: 6,
      }),
    ).rejects.toBeInstanceOf(InsufficientStockError);
  });

  it('keeps sum of ACTIVE reservations equal to reserved_quantity', async () => {
    const seeded = await seedWithStock(20);

    await reserve.execute({
      tenantId: seeded.tenantId,
      productId: seeded.productId,
      locationId: seeded.locationId,
      quantity: 3,
    });
    await reserve.execute({
      tenantId: seeded.tenantId,
      productId: seeded.productId,
      locationId: seeded.locationId,
      quantity: 5,
    });

    const balance = await balances.findByProductAndLocation(
      asTenantId(seeded.tenantId),
      asProductId(seeded.productId),
      asLocationId(seeded.locationId),
    );
    expect(balance).not.toBeNull();
    if (!balance) {
      return;
    }

    const activeSum = await reservations.sumActiveQuantity(
      asTenantId(seeded.tenantId),
      asProductId(seeded.productId),
      asLocationId(seeded.locationId),
    );

    expect(activeSum).toBe(8);
    expect(balance.reserved.value).toBe(activeSum);
  });

  it('releases an active reservation and restores available stock', async () => {
    const seeded = await seedWithStock(10);
    const reserved = await reserve.execute({
      tenantId: seeded.tenantId,
      productId: seeded.productId,
      locationId: seeded.locationId,
      quantity: 4,
    });

    const released = await release.execute({
      tenantId: seeded.tenantId,
      reservationId: reserved.reservationId,
    });

    expect(released.status).toBe('RELEASED');
    expect(released.reservedQuantity).toBe(0);

    const balance = await balances.findByProductAndLocation(
      asTenantId(seeded.tenantId),
      asProductId(seeded.productId),
      asLocationId(seeded.locationId),
    );
    expect(balance?.onHand.value).toBe(10);
    expect(balance?.reserved.value).toBe(0);

    const activeSum = await reservations.sumActiveQuantity(
      asTenantId(seeded.tenantId),
      asProductId(seeded.productId),
      asLocationId(seeded.locationId),
    );
    expect(activeSum).toBe(0);
  });

  it('consumes an active reservation by reducing on-hand and reserved together', async () => {
    const seeded = await seedWithStock(10);
    const reserved = await reserve.execute({
      tenantId: seeded.tenantId,
      productId: seeded.productId,
      locationId: seeded.locationId,
      quantity: 3,
    });

    const consumed = await consume.execute({
      tenantId: seeded.tenantId,
      userId: seeded.userId,
      reservationId: reserved.reservationId,
    });

    expect(consumed.status).toBe('CONSUMED');
    expect(consumed.onHandQuantity).toBe(7);
    expect(consumed.reservedQuantity).toBe(0);

    const balance = await balances.findByProductAndLocation(
      asTenantId(seeded.tenantId),
      asProductId(seeded.productId),
      asLocationId(seeded.locationId),
    );
    expect(balance?.onHand.value).toBe(7);
    expect(balance?.reserved.value).toBe(0);

    const reservation = await reservations.findById(
      asTenantId(seeded.tenantId),
      asReservationId(reserved.reservationId),
    );
    expect(reservation?.status).toBe('CONSUMED');

    const movementCount = await movements.countByTenant(asTenantId(seeded.tenantId));
    expect(movementCount).toBeGreaterThanOrEqual(2);
  });
});
