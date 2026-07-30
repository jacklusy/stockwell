export type TransferStockInput = {
  readonly tenantId: string;
  readonly userId: string;
  readonly productId: string;
  readonly fromLocationId: string;
  readonly toLocationId: string;
  readonly quantity: number;
  readonly idempotencyKey: string;
};
