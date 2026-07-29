import { ValueObject } from './value-object';

describe('ValueObject', () => {
  class SampleVo extends ValueObject<{ readonly value: string }> {
    constructor(value: string) {
      super({ value });
    }

    get value(): string {
      return this.props.value;
    }
  }

  it('equals another value object with the same props', () => {
    expect(new SampleVo('a').equals(new SampleVo('a'))).toBe(true);
  });

  it('does not equal a value object with different props', () => {
    expect(new SampleVo('a').equals(new SampleVo('b'))).toBe(false);
  });

  it('freezes props so they cannot be mutated', () => {
    const vo = new SampleVo('frozen');
    expect(() => {
      (vo as unknown as { props: { value: string } }).props.value = 'mutated';
    }).toThrow();
  });
});
