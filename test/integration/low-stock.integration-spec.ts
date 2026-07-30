import { Queue, Worker } from 'bullmq';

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
import { LowStockProcessor } from '@/modules/inventory/infrastructure/jobs/low-stock.processor';
import {
  LOW_STOCK_JOB_OPTIONS,
  LOW_STOCK_QUEUE,
} from '@/modules/inventory/infrastructure/jobs/low-stock.types';
import { IdempotencyKeyOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/idempotency-key.orm-entity';
import { LowStockAlertOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/low-stock-alert.orm-entity';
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

describe('Low-stock job (R-07)', () => {
  let adjust: AdjustStockUseCase;
  let processor: LowStockProcessor;
  let tenants: TypeOrmTenantRepository;
  let users: TypeOrmUserRepository;
  let products: TypeOrmProductRepository;
  let warehouses: TypeOrmWarehouseRepository;
  let locations: TypeOrmLocationRepository;
  let redisUrl: string;

  const now = new Date('2026-07-29T12:00:00.000Z');
  const clock: Clock = { now: () => now };
  const ids: IdGenerator = new UuidV7IdGenerator();

  beforeAll(async () => {
    const harness = await startTestHarness();
    const { dataSource: ds } = harness;
    redisUrl = harness.redisUrl;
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

    // Construct without BullMQ queue — only evaluateTenant is exercised.
    processor = Object.create(LowStockProcessor.prototype) as LowStockProcessor;
    Object.assign(processor, {
      products: ds.getRepository(ProductOrmEntity),
      balances: ds.getRepository(StockBalanceOrmEntity),
      alerts: ds.getRepository(LowStockAlertOrmEntity),
      tenants: ds.getRepository(TenantOrmEntity),
      logger: { warn: () => undefined },
    });
  }, 180_000);

  afterAll(async () => {
    await stopTestHarness();
  });

  beforeEach(async () => {
    const { dataSource: ds } = await startTestHarness();
    await truncateAll(ds);
  });

  it('emits one durable alert per product per day even when run twice', async () => {
    const tenant = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a1',
      name: 'Acme',
      slug: 'acme-low',
      now,
    });
    const user = User.create({
      id: '01900000-0000-7000-8000-0000000000b1',
      email: 'ops@acme-low.test',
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
      sku: 'SKU-LOW',
      name: 'Low Widget',
      unitOfMeasure: 'EACH',
      reorderPoint: 50,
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
      targetOnHand: 5,
      reason: 'below reorder',
      idempotencyKey: 'low-seed',
    });

    const first = await processor.evaluateTenant(tenant.id, 'corr-1');
    const second = await processor.evaluateTenant(tenant.id, 'corr-2');

    expect(first.alerted).toBe(1);
    expect(second.alerted).toBe(0);

    const { dataSource: ds } = await startTestHarness();
    const rows: Array<{ count: string }> = await ds.query(
      `SELECT COUNT(*)::text AS count FROM low_stock_alerts WHERE tenant_id = $1`,
      [tenant.id],
    );
    expect(rows[0]?.count).toBe('1');
  });

  it('retries exhausted jobs into the failed set (DLQ stand-in)', async () => {
    const queueName = `${LOW_STOCK_QUEUE}-dlq-proof`;
    const connection = { url: redisUrl, maxRetriesPerRequest: null };
    const queue = new Queue(queueName, { connection });
    const worker = new Worker(
      queueName,
      async () => {
        throw new Error('forced low-stock failure');
      },
      { connection },
    );

    try {
      const job = await queue.add(
        'evaluate-tenant',
        { tenantId: 'tenant-dlq', correlationId: 'corr-dlq' },
        {
          ...LOW_STOCK_JOB_OPTIONS,
          backoff: { type: 'fixed', delay: 50 },
        },
      );

      const deadline = Date.now() + 15_000;
      let failedJob = (
        await queue.getFailed(0, 20)
      ).find((row) => row.id === job.id);

      while (!failedJob && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        failedJob = (await queue.getFailed(0, 20)).find((row) => row.id === job.id);
      }

      expect(failedJob).toBeDefined();
      expect(failedJob?.attemptsMade).toBe(LOW_STOCK_JOB_OPTIONS.attempts);
      expect(LOW_STOCK_JOB_OPTIONS.removeOnFail).toBe(false);
    } finally {
      await worker.close();
      await queue.obliterate({ force: true });
      await queue.close();
    }
  }, 30_000);
});
