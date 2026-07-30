import { DomainError } from '@/shared/domain/domain-error';

export class InvalidEmailError extends DomainError {
  readonly code = 'INVALID_EMAIL';

  constructor(raw: string) {
    super('Email address is invalid', [{ field: 'email', issue: 'invalid_format' }]);
    void raw;
  }
}
