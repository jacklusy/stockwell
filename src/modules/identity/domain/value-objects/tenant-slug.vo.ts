import { DomainError } from '@/shared/domain/domain-error';
import { ValueObject } from '@/shared/domain/value-object';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class InvalidTenantSlugError extends DomainError {
  readonly code = 'INVALID_TENANT_SLUG';

  constructor() {
    super('Tenant slug is invalid', [{ field: 'slug', issue: 'invalid_format' }]);
  }
}

type Props = { readonly value: string };

export class TenantSlug extends ValueObject<Props> {
  private constructor(props: Props) {
    super(props);
  }

  static create(raw: string): TenantSlug {
    const normalised = raw.trim().toLowerCase();
    if (normalised.length < 2 || normalised.length > 64 || !SLUG_PATTERN.test(normalised)) {
      throw new InvalidTenantSlugError();
    }
    return new TenantSlug({ value: normalised });
  }

  get value(): string {
    return this.props.value;
  }
}
