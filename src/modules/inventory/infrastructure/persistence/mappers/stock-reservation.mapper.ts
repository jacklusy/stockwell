import { asLocationId, asProductId, asTenantId } from '@/shared/domain/branded-ids';

import { StockReservation } from '@/modules/inventory/domain/entities/stock-reservation.entity';

import type { StockReservationOrmEntity } from '../entities/stock-reservation.orm-entity';

export class StockReservationMapper {
  static toDomain(row: StockReservationOrmEntity): StockReservation {
    return StockReservation.reconstitute({
      id: row.id,
      tenantId: asTenantId(row.tenantId),
      productId: asProductId(row.productId),
      locationId: asLocationId(row.locationId),
      quantity: Number(row.quantity),
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  static toOrm(reservation: StockReservation): StockReservationOrmEntity {
    return {
      id: reservation.id,
      tenantId: reservation.tenantId,
      productId: reservation.productId,
      locationId: reservation.locationId,
      quantity: reservation.quantity.toFixed(3),
      status: reservation.status,
      referenceType: null,
      referenceId: null,
      expiresAt: null,
      createdAt: reservation.createdAt,
      updatedAt: reservation.updatedAt,
      createdBy: null,
      updatedBy: null,
    };
  }
}
