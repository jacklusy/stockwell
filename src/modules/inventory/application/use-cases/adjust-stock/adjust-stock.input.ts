export type AdjustStockInput = {
  readonly tenantId: string;
  readonly userId: string;
  readonly productId: string;
  readonly locationId: string;
  readonly targetOnHand: number;
  readonly reason: string;
  readonly idempotencyKey: string;
};
