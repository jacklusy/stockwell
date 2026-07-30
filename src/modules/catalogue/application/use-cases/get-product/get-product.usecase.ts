import { NotFoundError } from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asProductId, asTenantId } from '@/shared/domain/branded-ids';

import type { UnitOfMeasure } from '@/modules/catalogue/domain/entities/product.entity';
import {
  PRODUCT_REPOSITORY,
  type ProductRepository,
} from '@/modules/catalogue/domain/repositories/product.repository';

export type GetProductInput = {
  readonly tenantId: string;
  readonly productId: string;
};

export type GetProductOutput = {
  readonly id: string;
  readonly tenantId: string;
  readonly sku: string;
  readonly name: string;
  readonly unitOfMeasure: UnitOfMeasure;
  readonly reorderPoint: number | null;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export class GetProductUseCase implements UseCase<GetProductInput, GetProductOutput> {
  constructor(private readonly products: ProductRepository) {}

  static inject = [PRODUCT_REPOSITORY] as const;

  async execute(input: GetProductInput): Promise<GetProductOutput> {
    const product = await this.products.findById(
      asTenantId(input.tenantId),
      asProductId(input.productId),
    );
    if (!product) {
      throw new NotFoundError('Product not found');
    }

    return {
      id: product.id,
      tenantId: product.tenantId,
      sku: product.sku,
      name: product.name,
      unitOfMeasure: product.unitOfMeasure,
      reorderPoint: product.reorderPoint,
      isActive: product.isActive,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };
  }
}
