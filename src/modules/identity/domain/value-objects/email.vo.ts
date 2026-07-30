import { ValueObject } from '@/shared/domain/value-object';

import { InvalidEmailError } from '../errors/invalid-email.error';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type EmailProps = { readonly value: string };

export class Email extends ValueObject<EmailProps> {
  private constructor(props: EmailProps) {
    super(props);
  }

  static create(raw: string): Email {
    const normalised = raw.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalised) || normalised.length > 320) {
      throw new InvalidEmailError(raw);
    }
    return new Email({ value: normalised });
  }

  get value(): string {
    return this.props.value;
  }

  override toString(): string {
    return this.props.value;
  }
}
