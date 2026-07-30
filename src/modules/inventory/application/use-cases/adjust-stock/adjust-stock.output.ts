export type AdjustStockOutput = {
  readonly balanceId: string;
  readonly productId: string;
  readonly locationId: string;
  readonly onHandQuantity: number;
  readonly reservedQuantity: number;
  readonly availableQuantity: number;
  readonly version: number;
  readonly movementId: string | null;
  readonly quantityDelta: number;
};
