import { DomainError } from '@/shared/domain/domain-error';

export class ReservationNotActiveError extends DomainError {
  readonly code = 'RESERVATION_NOT_ACTIVE';

  constructor() {
    super('Only ACTIVE reservations can be changed', [{ field: 'status', issue: 'not_active' }]);
  }
}
