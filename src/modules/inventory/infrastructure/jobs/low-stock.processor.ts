import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type Job, Queue } from 'bullmq';
import { Repository } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';

import { ProductOrmEntity } from '@/modules/catalogue/infrastructure/persistence/entities/product.orm-entity';
import { TenantOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { StockBalanceOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-balance.orm-entity';

import { LowStockAlertOrmEntity } from '../persistence/entities/low-stock-alert.orm-entity';

import { LOW_STOCK_QUEUE, type LowStockJobPayload } from './low-stock.types';

const REPEAT_EVERY_MS = 60 * 60 * 1000;
const JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 2_000 },
  removeOnComplete: 50,
  /** Keep failed jobs in BullMQ's failed set (DLQ stand-in). */
  removeOnFail: false as const,
};

/**
 * Periodic low-stock evaluation (R-07).
 * Durable idempotency via low_stock_alerts unique (tenant, product, day).
 */
@Injectable()
@Processor(LOW_STOCK_QUEUE)
export class LowStockProcessor extends WorkerHost implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LowStockProcessor.name);

  constructor(
    @InjectQueue(LOW_STOCK_QUEUE) private readonly queue: Queue<LowStockJobPayload>,
    @InjectRepository(ProductOrmEntity)
    private readonly products: Repository<ProductOrmEntity>,
    @InjectRepository(StockBalanceOrmEntity)
    private readonly balances: Repository<StockBalanceOrmEntity>,
    @InjectRepository(LowStockAlertOrmEntity)
    private readonly alerts: Repository<LowStockAlertOrmEntity>,
    @InjectRepository(TenantOrmEntity)
    private readonly tenants: Repository<TenantOrmEntity>,
  ) {
    super();
  }

  async onModuleInit(): Promise<void> {
    await this.queue.add(
      'dispatch',
      { tenantId: '*', correlationId: 'low-stock-scheduler' },
      {
        ...JOB_OPTIONS,
        repeat: { every: REPEAT_EVERY_MS },
        jobId: 'low-stock-repeatable',
      },
    );
  }

  async onModuleDestroy(): Promise<void> {
    // Drain worker and close Redis connections on SIGTERM (R-06).
    if (this.worker) {
      await this.worker.close();
    }
    await this.queue.close();
  }

  async process(job: Job<LowStockJobPayload>): Promise<{ alerted: number; enqueued?: number }> {
    const correlationId = job.data.correlationId || String(job.id ?? 'unknown');

    if (job.data.tenantId === '*') {
      const tenants = await this.tenants.find({ select: ['id'] });
      for (const tenant of tenants) {
        await this.queue.add(
          'evaluate-tenant',
          { tenantId: tenant.id, correlationId },
          JOB_OPTIONS,
        );
      }
      return { alerted: 0, enqueued: tenants.length };
    }

    return this.evaluateTenant(job.data.tenantId, correlationId);
  }

  /** Exposed for integration tests without waiting on the repeatable schedule. */
  async evaluateTenant(
    tenantId: string,
    correlationId: string,
  ): Promise<{ alerted: number }> {
    const products = await this.products.find({
      where: { tenantId, isActive: true },
    });

    const alertDay = new Date().toISOString().slice(0, 10);
    let alerted = 0;

    for (const product of products) {
      if (product.reorderPoint === null || product.deletedAt !== null) {
        continue;
      }
      const reorder = Number(product.reorderPoint);
      const rows = await this.balances.find({
        where: { tenantId, productId: product.id },
      });
      const onHand = rows.reduce((sum, row) => sum + Number(row.onHandQuantity), 0);
      if (onHand >= reorder) {
        continue;
      }

      const inserted = await this.tryInsertAlert({
        tenantId,
        productId: product.id,
        alertDay,
        onHand,
        reorder,
        correlationId,
      });

      if (inserted) {
        alerted += 1;
        this.logger.warn({
          msg: 'Low stock detected',
          tenantId,
          correlationId,
          productId: product.id,
          onHand,
          reorderPoint: reorder,
        });
      }
    }

    return { alerted };
  }

  private async tryInsertAlert(params: {
    tenantId: string;
    productId: string;
    alertDay: string;
    onHand: number;
    reorder: number;
    correlationId: string;
  }): Promise<boolean> {
    const result: unknown[] = await this.alerts.query(
      `
      INSERT INTO low_stock_alerts
        (id, tenant_id, product_id, alert_day, on_hand_quantity, reorder_point, correlation_id)
      VALUES
        ($1, $2, $3, $4::date, $5, $6, $7)
      ON CONFLICT (tenant_id, product_id, alert_day) DO NOTHING
      RETURNING id
      `,
      [
        uuidv7(),
        params.tenantId,
        params.productId,
        params.alertDay,
        params.onHand,
        params.reorder,
        params.correlationId,
      ],
    );
    return result.length > 0;
  }
}
