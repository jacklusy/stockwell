import { Product as ProductEntity } from '@/modules/catalogue/domain/entities/product.entity';
import type { Product } from '@/modules/catalogue/domain/entities/product.entity';

import { ProductOrmEntity } from '../entities/product.orm-entity';

export class ProductMapper {
  static toDomain(orm: ProductOrmEntity): Product {
    return ProductEntity.reconstitute({
      id: orm.id,
      tenantId: orm.tenantId,
      sku: orm.sku,
      name: orm.name,
      unitOfMeasure: orm.unitOfMeasure,
      reorderPoint: orm.reorderPoint === null ? null : Number(orm.reorderPoint),
      isActive: orm.isActive,
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
      deletedAt: orm.deletedAt,
    });
  }

  static toOrm(domain: Product): ProductOrmEntity {
    const orm = new ProductOrmEntity();
    orm.id = domain.id;
    orm.tenantId = domain.tenantId;
    orm.sku = domain.sku;
    orm.name = domain.name;
    orm.unitOfMeasure = domain.unitOfMeasure;
    orm.reorderPoint =
      domain.reorderPoint === null ? null : domain.reorderPoint.toFixed(3);
    orm.isActive = domain.isActive;
    orm.createdAt = domain.createdAt;
    orm.updatedAt = domain.updatedAt;
    orm.createdBy = null;
    orm.updatedBy = null;
    orm.deletedAt = domain.deletedAt;
    return orm;
  }
}
