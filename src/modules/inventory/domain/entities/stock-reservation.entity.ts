import type { LocationId, ProductId, TenantId } from '@/shared/domain/branded-ids';

import { ReservationNotActiveError } from '../errors/reservation.errors';

export type ReservationId = string & { readonly __brand: 'ReservationId' };

export function asReservationId(value: string): ReservationId {
  return value as ReservationId;
}

export type ReservationStatus = 'ACTIVE' | 'RELEASED' | 'CONSUMED';

export class StockReservation {
  private constructor(
    public readonly id: ReservationId,
    public readonly tenantId: TenantId,
    public readonly productId: ProductId,
    public readonly locationId: LocationId,
    public readonly quantity: number,
    private _status: ReservationStatus,
    public readonly createdAt: Date,
    private _updatedAt: Date,
  ) {}

  static create(params: {
    id: string;
    tenantId: TenantId;
    productId: ProductId;
    locationId: LocationId;
    quantity: number;
    now: Date;
  }): StockReservation {
    return new StockReservation(
      asReservationId(params.id),
      params.tenantId,
      params.productId,
      params.locationId,
      params.quantity,
      'ACTIVE',
      params.now,
      params.now,
    );
  }

  static reconstitute(params: {
    id: string;
    tenantId: TenantId;
    productId: ProductId;
    locationId: LocationId;
    quantity: number;
    status: ReservationStatus;
    createdAt: Date;
    updatedAt: Date;
  }): StockReservation {
    return new StockReservation(
      asReservationId(params.id),
      params.tenantId,
      params.productId,
      params.locationId,
      params.quantity,
      params.status,
      params.createdAt,
      params.updatedAt,
    );
  }

  get status(): ReservationStatus {
    return this._status;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  release(now: Date): void {
    if (this._status !== 'ACTIVE') {
      throw new ReservationNotActiveError();
    }
    this._status = 'RELEASED';
    this._updatedAt = now;
  }

  consume(now: Date): void {
    if (this._status !== 'ACTIVE') {
      throw new ReservationNotActiveError();
    }
    this._status = 'CONSUMED';
    this._updatedAt = now;
  }
}
