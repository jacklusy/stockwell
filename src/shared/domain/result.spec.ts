import { err, isErr, isOk, ok } from './result';

describe('Result', () => {
  it('wraps ok and err values', () => {
    const success = ok(1);
    const failure = err('x');
    expect(isOk(success)).toBe(true);
    expect(success.value).toBe(1);
    expect(isErr(failure)).toBe(true);
    expect(failure.error).toBe('x');
    expect(isOk(failure)).toBe(false);
    expect(isErr(success)).toBe(false);
  });
});
