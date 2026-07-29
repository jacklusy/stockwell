import {
  CLOCK,
  ID_GENERATOR,
  type Clock,
  type IdGenerator,
} from '@/shared/application';
import { ConflictError } from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId } from '@/shared/domain/branded-ids';

import { Product } from '@/modules/catalogue/domain/entities/product.entity';
import {
  PRODUCT_REPOSITORY,
  type ProductRepository,
} from '@/modules/catalogue/domain/repositories/product.repository';

import type { CreateProductInput } from './create-product.input';
import type { CreateProductOutput } from './create-product.output';

export class CreateProductUseCase implements UseCase<CreateProductInput, CreateProductOutput> {
  constructor(
    private readonly products: ProductRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  static inject = [PRODUCT_REPOSITORY, CLOCK, ID_GENERATOR] as const;

  async execute(input: CreateProductInput): Promise<CreateProductOutput> {
    const tenantId = asTenantId(input.tenantId);
    const existing = await this.products.findBySku(tenantId, input.sku);
    if (existing) {
      throw new ConflictError('Product SKU already exists', [
        { field: 'sku', issue: 'already_taken' },
      ]);
    }

    const now = this.clock.now();
    const product = Product.create({
      id: this.ids.generate(),
      tenantId,
      sku: input.sku,
      name: input.name,
      unitOfMeasure: input.unitOfMeasure,
      reorderPoint: input.reorderPoint ?? null,
      now,
    });

    await this.products.save(tenantId, product);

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
