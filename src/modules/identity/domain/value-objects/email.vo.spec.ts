import { InvalidEmailError } from '../errors/invalid-email.error';

import { Email } from './email.vo';

describe('Email', () => {
  it('accepts a normalised valid address', () => {
    const email = Email.create('  Ada@Example.COM ');
    expect(email.value).toBe('ada@example.com');
  });

  it('rejects an invalid email at construction', () => {
    expect(() => Email.create('not-an-email')).toThrow(InvalidEmailError);
    expect(() => Email.create('missing-at.com')).toThrow(InvalidEmailError);
  });
});
