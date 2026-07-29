import type { LocationId, ProductId, StockBalanceId, TenantId } from '@/shared/domain/branded-ids';

import type { StockBalance } from '../entities/stock-balance.entity';

export const STOCK_BALANCE_REPOSITORY = Symbol('STOCK_BALANCE_REPOSITORY');

export interface StockBalanceRepository {
  /**
   * Persist with optimistic concurrency.
   * @param expectedVersion version loaded before domain mutation
   */
  save(
    tenantId: TenantId,
    balance: StockBalance,
    expectedVersion: number,
  ): Promise<void>;

  findById(tenantId: TenantId, id: StockBalanceId): Promise<StockBalance | null>;

  findByProductAndLocation(
    tenantId: TenantId,
    productId: ProductId,
    locationId: LocationId,
  ): Promise<StockBalance | null>;
}
