import { DomainError } from '@/shared/domain/domain-error';

export class InsufficientStockError extends DomainError {
  readonly code = 'INSUFFICIENT_STOCK';

  constructor() {
    super('Requested quantity exceeds available stock', [
      { field: 'quantity', issue: 'exceeds_available' },
    ]);
  }
}

export class ReservationExceedsAvailableError extends DomainError {
  readonly code = 'RESERVATION_EXCEEDS_AVAILABLE';

  constructor() {
    super('Reserved quantity cannot exceed on-hand quantity', [
      { field: 'reservedQuantity', issue: 'exceeds_on_hand' },
    ]);
  }
}

export class AdjustmentReasonRequiredError extends DomainError {
  readonly code = 'ADJUSTMENT_REASON_REQUIRED';

  constructor() {
    super('A reason is required for stock adjustments', [
      { field: 'reason', issue: 'required' },
    ]);
  }
}
