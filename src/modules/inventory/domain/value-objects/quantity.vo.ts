import { DomainError } from '@/shared/domain/domain-error';
import { ValueObject } from '@/shared/domain/value-object';

export class InvalidQuantityError extends DomainError {
  readonly code = 'INVALID_QUANTITY';

  constructor(message = 'Quantity must be a non-negative finite number') {
    super(message, [{ field: 'quantity', issue: 'invalid' }]);
  }
}

type Props = { readonly value: number };

/**
 * Non-negative stock quantity. Construction is the validation gate —
 * once you hold a Quantity, downstream code need not re-check sign.
 */
export class Quantity extends ValueObject<Props> {
  private constructor(props: Props) {
    super(props);
  }

  static of(raw: number): Quantity {
    if (!Number.isFinite(raw) || raw < 0) {
      throw new InvalidQuantityError();
    }
    // Keep 3 decimal places to match numeric(14,3)
    const normalised = Math.round(raw * 1000) / 1000;
    return new Quantity({ value: normalised });
  }

  static zero(): Quantity {
    return Quantity.of(0);
  }

  get value(): number {
    return this.props.value;
  }

  add(other: Quantity): Quantity {
    return Quantity.of(this.value + other.value);
  }

  subtract(other: Quantity): Quantity {
    return Quantity.of(this.value - other.value);
  }

  isGreaterThan(other: Quantity): boolean {
    return this.value > other.value;
  }

  isLessThan(other: Quantity): boolean {
    return this.value < other.value;
  }

  equalsValue(other: Quantity): boolean {
    return this.value === other.value;
  }
}
