export const LOW_STOCK_QUEUE = 'low-stock-evaluation';

export type LowStockJobPayload = {
  readonly tenantId: string;
  readonly correlationId: string;
};
