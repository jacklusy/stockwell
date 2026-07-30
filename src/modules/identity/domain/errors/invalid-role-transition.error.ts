import { DomainError } from '@/shared/domain/domain-error';

export class InvalidRoleTransitionError extends DomainError {
  readonly code = 'INVALID_ROLE_TRANSITION';

  constructor(message: string) {
    super(message, [{ field: 'role', issue: 'invalid_transition' }]);
  }
}
