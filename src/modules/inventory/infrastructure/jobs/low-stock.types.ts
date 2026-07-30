export const LOW_STOCK_QUEUE = 'low-stock-evaluation';

/** Shared BullMQ options — retries then retain in failed set (DLQ stand-in). */
export const LOW_STOCK_JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 2_000 },
  removeOnComplete: 50,
  removeOnFail: false as const,
};

export type LowStockJobPayload = {
  readonly tenantId: string;
  readonly correlationId: string;
};
