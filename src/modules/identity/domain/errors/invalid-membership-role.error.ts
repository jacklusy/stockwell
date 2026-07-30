import { DomainError } from '@/shared/domain/domain-error';

export class InvalidMembershipRoleError extends DomainError {
  readonly code = 'INVALID_MEMBERSHIP_ROLE';

  constructor() {
    super('Membership role is invalid', [{ field: 'role', issue: 'invalid' }]);
  }
}
