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

  /**
   * Lock balances for transfer. Callers must pass ids already sorted ascending
   * so A→B and B→A acquire locks in the same order and cannot deadlock.
   */
  lockByIdsOrdered(
    tenantId: TenantId,
    orderedIds: readonly StockBalanceId[],
  ): Promise<StockBalance[]>;
}
