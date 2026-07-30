import { asLocationId, asProductId, asTenantId } from '@/shared/domain/branded-ids';

import { ReservationNotActiveError } from '../errors/reservation.errors';

import { StockReservation } from './stock-reservation.entity';

describe('StockReservation', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const ids = {
    id: '01900000-0000-7000-8000-0000000000r1',
    tenantId: asTenantId('01900000-0000-7000-8000-0000000000a1'),
    productId: asProductId('01900000-0000-7000-8000-0000000000f1'),
    locationId: asLocationId('01900000-0000-7000-8000-0000000000e1'),
  };

  it('releases and consumes an active reservation', () => {
    const reservation = StockReservation.create({ ...ids, quantity: 3, now });
    expect(reservation.status).toBe('ACTIVE');

    const later = new Date('2026-01-02T00:00:00.000Z');
    reservation.release(later);
    expect(reservation.status).toBe('RELEASED');
    expect(reservation.updatedAt).toEqual(later);
  });

  it('consumes an active reservation', () => {
    const reservation = StockReservation.create({ ...ids, quantity: 2, now });
    reservation.consume(now);
    expect(reservation.status).toBe('CONSUMED');
  });

  it('rejects release/consume when not active', () => {
    const reservation = StockReservation.create({ ...ids, quantity: 1, now });
    reservation.release(now);
    expect(() => reservation.release(now)).toThrow(ReservationNotActiveError);
    expect(() => reservation.consume(now)).toThrow(ReservationNotActiveError);
  });

  it('reconstitutes', () => {
    const reservation = StockReservation.reconstitute({
      ...ids,
      id: ids.id,
      quantity: 4,
      status: 'CONSUMED',
      createdAt: now,
      updatedAt: now,
    });
    expect(reservation.quantity).toBe(4);
    expect(reservation.status).toBe('CONSUMED');
  });
});
