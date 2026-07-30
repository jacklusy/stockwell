import type { ProductId, TenantId } from '@/shared/domain/branded-ids';
import type { PaginatedResult } from '@/shared/domain/pagination';

import type { Product } from '../entities/product.entity';

export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');

export type ProductListParams = {
  readonly page: number;
  readonly limit: number;
};

export interface ProductRepository {
  save(tenantId: TenantId, product: Product): Promise<void>;
  findById(tenantId: TenantId, id: ProductId): Promise<Product | null>;
  findBySku(tenantId: TenantId, sku: string): Promise<Product | null>;
  list(tenantId: TenantId, params: ProductListParams): Promise<PaginatedResult<Product>>;
}
