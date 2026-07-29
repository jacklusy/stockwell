import type { LocationId, ProductId, TenantId } from '@/shared/domain/branded-ids';

import type { ReservationId, StockReservation } from '../entities/stock-reservation.entity';

export const STOCK_RESERVATION_REPOSITORY = Symbol('STOCK_RESERVATION_REPOSITORY');

export interface StockReservationRepository {
  save(tenantId: TenantId, reservation: StockReservation): Promise<void>;
  findById(tenantId: TenantId, id: ReservationId): Promise<StockReservation | null>;
  sumActiveQuantity(
    tenantId: TenantId,
    productId: ProductId,
    locationId: LocationId,
  ): Promise<number>;
}
