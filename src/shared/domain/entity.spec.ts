import { Entity } from './entity';

describe('Entity', () => {
  class SampleEntity extends Entity {
    constructor(id: string) {
      super(id);
    }
  }

  it('considers two entities with the same id equal', () => {
    const a = new SampleEntity('id-1');
    const b = new SampleEntity('id-1');

    expect(a.equals(b)).toBe(true);
  });

  it('considers entities with different ids unequal', () => {
    const a = new SampleEntity('id-1');
    const b = new SampleEntity('id-2');

    expect(a.equals(b)).toBe(false);
  });

  it('does not equal null or undefined', () => {
    const a = new SampleEntity('id-1');

    expect(a.equals(null)).toBe(false);
    expect(a.equals(undefined)).toBe(false);
  });
});
