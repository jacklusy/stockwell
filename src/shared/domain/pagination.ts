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
