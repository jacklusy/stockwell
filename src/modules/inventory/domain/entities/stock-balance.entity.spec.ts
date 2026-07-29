import {
  AdjustmentReasonRequiredError,
  InsufficientStockError,
  ReservationExceedsAvailableError,
} from '../errors/inventory.errors';
import { StockAdjustedEvent } from '../events/stock-adjusted.event';
import { Quantity } from '../value-objects/quantity.vo';

import { StockBalance } from './stock-balance.entity';

describe('StockBalance', () => {
  const now = new Date('2026-07-29T10:00:00.000Z');
  const later = new Date('2026-07-29T11:00:00.000Z');

  function emptyBalance(): StockBalance {
    return StockBalance.create({
      id: '01900000-0000-7000-8000-000000000101',
      tenantId: '01900000-0000-7000-8000-000000000001',
      productId: '01900000-0000-7000-8000-000000000201',
      locationId: '01900000-0000-7000-8000-000000000301',
      now,
    });
  }

  it('starts at zero on hand and reserved', () => {
    const balance = emptyBalance();
    expect(balance.onHand.value).toBe(0);
    expect(balance.reserved.value).toBe(0);
    expect(balance.available.value).toBe(0);
    expect(balance.version).toBe(1);
  });

  it('receives stock and emits a domain event plus movement draft', () => {
    const balance = emptyBalance();
    balance.receive(Quantity.of(10), later);

    expect(balance.onHand.value).toBe(10);
    expect(balance.version).toBe(2);

    const events = balance.pullDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(StockAdjustedEvent);
    expect((events[0] as StockAdjustedEvent).quantityDelta).toBe(10);

    const movements = balance.pullPendingMovements();
    expect(movements).toEqual([
      {
        type: 'RECEIPT',
        quantityDelta: 10,
        resultingQuantity: 10,
        reason: null,
      },
    ]);
  });

  it('issues only when available quantity is sufficient', () => {
    const balance = emptyBalance();
    balance.receive(Quantity.of(5), now);
    balance.pullDomainEvents();
    balance.pullPendingMovements();

    expect(() => balance.issue(Quantity.of(6), later)).toThrow(InsufficientStockError);

    balance.issue(Quantity.of(2), later);
    expect(balance.onHand.value).toBe(3);
    expect(balance.pullPendingMovements()[0]?.type).toBe('ISSUE');
  });

  it('requires a non-blank reason for adjustments', () => {
    const balance = emptyBalance();
    balance.receive(Quantity.of(5), now);
    expect(() => balance.adjust(Quantity.of(4), '   ', later)).toThrow(
      AdjustmentReasonRequiredError,
    );
  });

  it('adjusts to an absolute target and records a signed delta', () => {
    const balance = emptyBalance();
    balance.receive(Quantity.of(10), now);
    balance.pullDomainEvents();
    balance.pullPendingMovements();

    balance.adjust(Quantity.of(7), 'cycle count', later);
    expect(balance.onHand.value).toBe(7);
    expect(balance.pullPendingMovements()).toEqual([
      {
        type: 'ADJUSTMENT',
        quantityDelta: -3,
        resultingQuantity: 7,
        reason: 'cycle count',
      },
    ]);
  });

  it('no-ops when adjusting to the same quantity', () => {
    const balance = emptyBalance();
    balance.receive(Quantity.of(5), now);
    balance.pullDomainEvents();
    balance.pullPendingMovements();

    balance.adjust(Quantity.of(5), 'noop', later);
    expect(balance.pullPendingMovements()).toHaveLength(0);
    expect(balance.pullDomainEvents()).toHaveLength(0);
    expect(balance.version).toBe(2);
  });

  it('rejects adjustments that would leave reserved above on-hand', () => {
    const balance = StockBalance.reconstitute({
      id: '01900000-0000-7000-8000-000000000101',
      tenantId: '01900000-0000-7000-8000-000000000001',
      productId: '01900000-0000-7000-8000-000000000201',
      locationId: '01900000-0000-7000-8000-000000000301',
      onHandQuantity: 10,
      reservedQuantity: 4,
      version: 3,
      createdAt: now,
      updatedAt: now,
    });

    expect(() => balance.adjust(Quantity.of(3), 'shrink', later)).toThrow(
      ReservationExceedsAvailableError,
    );
  });

  it('transfers out only from available stock', () => {
    const balance = emptyBalance();
    balance.receive(Quantity.of(10), now);
    balance.pullPendingMovements();
    balance.reserve(Quantity.of(4), later);

    expect(() => balance.transferOut(Quantity.of(7), later)).toThrow(InsufficientStockError);
    balance.transferOut(Quantity.of(6), later);
    expect(balance.onHand.value).toBe(4);
    expect(balance.reserved.value).toBe(4);
    expect(balance.pullPendingMovements()[0]?.type).toBe('TRANSFER_OUT');
  });

  it('transfers in by increasing on-hand', () => {
    const balance = emptyBalance();
    balance.transferIn(Quantity.of(3), later);
    expect(balance.onHand.value).toBe(3);
    expect(balance.pullPendingMovements()[0]?.type).toBe('TRANSFER_IN');
  });

  it('reserves only available quantity and consumes by reducing reserved first', () => {
    const balance = emptyBalance();
    balance.receive(Quantity.of(10), now);
    balance.pullPendingMovements();

    expect(() => balance.reserve(Quantity.of(11), later)).toThrow(InsufficientStockError);
    balance.reserve(Quantity.of(4), later);
    expect(balance.available.value).toBe(6);

    balance.consumeReservation(Quantity.of(4), later);
    expect(balance.onHand.value).toBe(6);
    expect(balance.reserved.value).toBe(0);
  });

  it('reconstitutes persisted state', () => {
    const balance = StockBalance.reconstitute({
      id: '01900000-0000-7000-8000-000000000101',
      tenantId: '01900000-0000-7000-8000-000000000001',
      productId: '01900000-0000-7000-8000-000000000201',
      locationId: '01900000-0000-7000-8000-000000000301',
      onHandQuantity: 8,
      reservedQuantity: 2,
      version: 4,
      createdAt: now,
      updatedAt: later,
    });

    expect(balance.available.value).toBe(6);
    expect(balance.version).toBe(4);
    expect(balance.tenantId).toBe('01900000-0000-7000-8000-000000000001');
    expect(balance.productId).toBe('01900000-0000-7000-8000-000000000201');
    expect(balance.locationId).toBe('01900000-0000-7000-8000-000000000301');
  });

  it('releases a reservation back to available', () => {
    const balance = emptyBalance();
    balance.receive(Quantity.of(10), later);
    balance.reserve(Quantity.of(4), later);
    balance.releaseReservation(Quantity.of(4), later);
    expect(balance.reserved.value).toBe(0);
    expect(balance.available.value).toBe(10);
  });

  it('rejects releasing more than reserved', () => {
    const balance = emptyBalance();
    balance.receive(Quantity.of(5), later);
    balance.reserve(Quantity.of(2), later);
    expect(() => balance.releaseReservation(Quantity.of(3), later)).toThrow(
      ReservationExceedsAvailableError,
    );
  });
});
