import { InvalidQuantityError, Quantity } from './quantity.vo';

describe('Quantity', () => {
  it('accepts zero and positive finite values', () => {
    expect(Quantity.zero().value).toBe(0);
    expect(Quantity.of(12.345).value).toBe(12.345);
  });

  it('rejects negative and non-finite values', () => {
    expect(() => Quantity.of(-1)).toThrow(InvalidQuantityError);
    expect(() => Quantity.of(Number.NaN)).toThrow(InvalidQuantityError);
    expect(() => Quantity.of(Number.POSITIVE_INFINITY)).toThrow(InvalidQuantityError);
  });

  it('adds and subtracts without going negative', () => {
    const a = Quantity.of(10);
    const b = Quantity.of(3.5);
    expect(a.add(b).value).toBe(13.5);
    expect(a.subtract(b).value).toBe(6.5);
    expect(() => b.subtract(a)).toThrow(InvalidQuantityError);
  });

  it('compares values', () => {
    expect(Quantity.of(5).isGreaterThan(Quantity.of(4))).toBe(true);
    expect(Quantity.of(5).isLessThan(Quantity.of(4))).toBe(false);
    expect(Quantity.of(5).equalsValue(Quantity.of(5))).toBe(true);
  });
});
