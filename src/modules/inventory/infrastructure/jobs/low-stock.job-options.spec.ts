import { LOW_STOCK_JOB_OPTIONS } from './low-stock.types';

describe('LOW_STOCK_JOB_OPTIONS (R-07)', () => {
  it('retries with exponential backoff then retains failed jobs as DLQ', () => {
    expect(LOW_STOCK_JOB_OPTIONS.attempts).toBe(3);
    expect(LOW_STOCK_JOB_OPTIONS.backoff).toEqual({
      type: 'exponential',
      delay: 2_000,
    });
    expect(LOW_STOCK_JOB_OPTIONS.removeOnFail).toBe(false);
  });
});
