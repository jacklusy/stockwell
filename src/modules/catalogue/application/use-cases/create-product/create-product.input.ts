import type { UnitOfMeasure } from '@/modules/catalogue/domain/entities/product.entity';

export type CreateProductInput = {
  readonly tenantId: string;
  readonly sku: string;
  readonly name: string;
  readonly unitOfMeasure: UnitOfMeasure;
  readonly reorderPoint?: number | null;
};
