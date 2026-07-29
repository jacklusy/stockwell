import { normalizePagination } from '@/shared/application/pagination';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId } from '@/shared/domain/branded-ids';

import type { UnitOfMeasure } from '@/modules/catalogue/domain/entities/product.entity';
import {
  PRODUCT_REPOSITORY,
  type ProductRepository,
} from '@/modules/catalogue/domain/repositories/product.repository';

export type ListProductsInput = {
  readonly tenantId: string;
  readonly page?: number;
  readonly limit?: number;
};

export type ListProductsOutput = {
  readonly data: ReadonlyArray<{
    id: string;
    tenantId: string;
    sku: string;
    name: string;
    unitOfMeasure: UnitOfMeasure;
    reorderPoint: number | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  }>;
  readonly meta: {
    page: number;
    limit: number;
    total: number;
  };
};

export class ListProductsUseCase implements UseCase<ListProductsInput, ListProductsOutput> {
  constructor(private readonly products: ProductRepository) {}

  static inject = [PRODUCT_REPOSITORY] as const;

  async execute(input: ListProductsInput): Promise<ListProductsOutput> {
    const { page, limit } = normalizePagination(input);
    const result = await this.products.list(asTenantId(input.tenantId), { page, limit });

    return {
      data: result.data.map((product) => ({
        id: product.id,
        tenantId: product.tenantId,
        sku: product.sku,
        name: product.name,
        unitOfMeasure: product.unitOfMeasure,
        reorderPoint: product.reorderPoint,
        isActive: product.isActive,
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString(),
      })),
      meta: result.meta,
    };
  }
}
