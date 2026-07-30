export type TransferStockOutput = {
  readonly productId: string;
  readonly fromLocationId: string;
  readonly toLocationId: string;
  readonly quantity: number;
  readonly fromBalanceId: string;
  readonly toBalanceId: string;
  readonly fromOnHand: number;
  readonly toOnHand: number;
  readonly transferOutMovementId: string;
  readonly transferInMovementId: string;
};
