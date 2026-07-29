import type { UnitOfMeasure } from '@/modules/catalogue/domain/entities/product.entity';

export type CreateProductOutput = {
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
