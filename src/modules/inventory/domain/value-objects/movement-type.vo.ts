import { DomainError } from '@/shared/domain/domain-error';
import { ValueObject } from '@/shared/domain/value-object';

export const MOVEMENT_TYPES = [
  'RECEIPT',
  'ISSUE',
  'ADJUSTMENT',
  'TRANSFER_OUT',
  'TRANSFER_IN',
] as const;

export type MovementTypeName = (typeof MOVEMENT_TYPES)[number];

export class InvalidMovementTypeError extends DomainError {
  readonly code = 'INVALID_MOVEMENT_TYPE';

  constructor() {
    super('Movement type is invalid', [{ field: 'type', issue: 'invalid' }]);
  }
}

type Props = { readonly value: MovementTypeName };

export class MovementType extends ValueObject<Props> {
  private constructor(props: Props) {
    super(props);
  }

  static create(raw: string): MovementType {
    if (!(MOVEMENT_TYPES as readonly string[]).includes(raw)) {
      throw new InvalidMovementTypeError();
    }
    return new MovementType({ value: raw as MovementTypeName });
  }

  get value(): MovementTypeName {
    return this.props.value;
  }

  isAdjustment(): boolean {
    return this.value === 'ADJUSTMENT';
  }
}
