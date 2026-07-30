import { StockBalance } from '@/modules/inventory/domain/entities/stock-balance.entity';

import type { StockBalanceOrmEntity } from '../entities/stock-balance.orm-entity';

export class StockBalanceMapper {
  static toDomain(row: StockBalanceOrmEntity): StockBalance {
    return StockBalance.reconstitute({
      id: row.id,
      tenantId: row.tenantId,
      productId: row.productId,
      locationId: row.locationId,
      onHandQuantity: Number(row.onHandQuantity),
      reservedQuantity: Number(row.reservedQuantity),
      version: row.version,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  static toOrm(balance: StockBalance): StockBalanceOrmEntity {
    return {
      id: balance.id,
      tenantId: balance.tenantId,
      productId: balance.productId,
      locationId: balance.locationId,
      onHandQuantity: balance.onHand.value.toFixed(3),
      reservedQuantity: balance.reserved.value.toFixed(3),
      version: balance.version,
      createdAt: balance.createdAt,
      updatedAt: balance.updatedAt,
      createdBy: null,
      updatedBy: null,
    };
  }
}
