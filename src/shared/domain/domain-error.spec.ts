import { DomainError } from './domain-error';

class SampleDomainError extends DomainError {
  readonly code = 'SAMPLE_ERROR';
}

describe('DomainError', () => {
  it('exposes a stable code and optional details', () => {
    const error = new SampleDomainError('something went wrong', [
      { field: 'quantity', issue: 'negative' },
    ]);

    expect(error.code).toBe('SAMPLE_ERROR');
    expect(error.message).toBe('something went wrong');
    expect(error.details).toEqual([{ field: 'quantity', issue: 'negative' }]);
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(DomainError);
  });
});
