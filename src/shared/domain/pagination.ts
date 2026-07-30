export type PaginationInput = {
  readonly page?: number;
  readonly limit?: number;
};

export type PaginationMeta = {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
};

export type PaginatedResult<T> = {
  readonly data: readonly T[];
  readonly meta: PaginationMeta;
};

/** Clamp list pagination to API conventions (page ≥ 1, limit ≤ 100). */
export function normalizePagination(input: PaginationInput = {}): {
  readonly page: number;
  readonly limit: number;
  readonly skip: number;
} {
  const page = Math.max(1, input.page ?? 1);
  const limit = Math.min(100, Math.max(1, input.limit ?? 20));
  return { page, limit, skip: (page - 1) * limit };
}
