import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { ProductOrmEntity } from '@/modules/catalogue/infrastructure/persistence/entities/product.orm-entity';
import { StockBalanceOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-balance.orm-entity';

import { LOW_STOCK_QUEUE, type LowStockJobPayload } from './low-stock.types';

import type { Job } from 'bullmq';

/**
 * Periodic low-stock evaluation. Idempotent: re-running for the same tenant
 * only logs each below-reorder product once per execution (no duplicate alerts table yet).
 */
@Injectable()
@Processor(LOW_STOCK_QUEUE)
export class LowStockProcessor extends WorkerHost {
  private readonly logger = new Logger(LowStockProcessor.name);

  constructor(
    @InjectRepository(ProductOrmEntity)
    private readonly products: Repository<ProductOrmEntity>,
    @InjectRepository(StockBalanceOrmEntity)
    private readonly balances: Repository<StockBalanceOrmEntity>,
  ) {
    super();
  }

  async process(job: Job<LowStockJobPayload>): Promise<{ alerted: number }> {
    const { tenantId, correlationId } = job.data;
    const products = await this.products.find({
      where: { tenantId, isActive: true },
    });

    const alerted = new Set<string>();
    for (const product of products) {
      if (product.reorderPoint === null || product.deletedAt !== null) {
        continue;
      }
      const reorder = Number(product.reorderPoint);
      const rows = await this.balances.find({
        where: { tenantId, productId: product.id },
      });
      const onHand = rows.reduce((sum, row) => sum + Number(row.onHandQuantity), 0);
      if (onHand < reorder && !alerted.has(product.id)) {
        alerted.add(product.id);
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

    return { alerted: alerted.size };
  }
}
