export type TenantId = string & { readonly __brand: 'TenantId' };
export type UserId = string & { readonly __brand: 'UserId' };
export type ProductId = string & { readonly __brand: 'ProductId' };
export type WarehouseId = string & { readonly __brand: 'WarehouseId' };
export type LocationId = string & { readonly __brand: 'LocationId' };
export type StockBalanceId = string & { readonly __brand: 'StockBalanceId' };

export function asTenantId(value: string): TenantId {
  return value as TenantId;
}

export function asUserId(value: string): UserId {
  return value as UserId;
}

export function asProductId(value: string): ProductId {
  return value as ProductId;
}

export function asWarehouseId(value: string): WarehouseId {
  return value as WarehouseId;
}

export function asLocationId(value: string): LocationId {
  return value as LocationId;
}

export function asStockBalanceId(value: string): StockBalanceId {
  return value as StockBalanceId;
}
