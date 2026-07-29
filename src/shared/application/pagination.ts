import type { PaginationInput } from '@/shared/domain/pagination';

export type { PaginatedResult, PaginationMeta, PaginationInput } from '@/shared/domain/pagination';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export function normalizePagination(input: PaginationInput): { page: number; limit: number } {
  const page = Number.isFinite(input.page) ? Math.max(1, Math.trunc(input.page as number)) : DEFAULT_PAGE;
  const rawLimit = Number.isFinite(input.limit)
    ? Math.trunc(input.limit as number)
    : DEFAULT_LIMIT;
  const limit = Math.min(MAX_LIMIT, Math.max(1, rawLimit));
  return { page, limit };
}
