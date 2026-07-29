import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type Repository } from 'typeorm';

import type { ProductId, TenantId } from '@/shared/domain/branded-ids';
import type { PaginatedResult } from '@/shared/domain/pagination';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type { Product } from '@/modules/catalogue/domain/entities/product.entity';
import type {
  ProductListParams,
  ProductRepository,
} from '@/modules/catalogue/domain/repositories/product.repository';

import { ProductOrmEntity } from '../entities/product.orm-entity';
import { ProductMapper } from '../mappers/product.mapper';

@Injectable()
export class TypeOrmProductRepository implements ProductRepository {
  constructor(
    @InjectRepository(ProductOrmEntity)
    private readonly repo: Repository<ProductOrmEntity>,
  ) {}

  private get repository(): Repository<ProductOrmEntity> {
    return getCurrentEntityManager()?.getRepository(ProductOrmEntity) ?? this.repo;
  }

  async save(tenantId: TenantId, product: Product): Promise<void> {
    if (product.tenantId !== tenantId) {
      throw new Error('Tenant mismatch when saving product');
    }
    await this.repository.save(ProductMapper.toOrm(product));
  }

  async findById(tenantId: TenantId, id: ProductId): Promise<Product | null> {
    const row = await this.repository.findOne({
      where: { id, tenantId, deletedAt: IsNull() },
    });
    return row ? ProductMapper.toDomain(row) : null;
  }

  async findBySku(tenantId: TenantId, sku: string): Promise<Product | null> {
    const row = await this.repository.findOne({
      where: { tenantId, sku: sku.trim(), deletedAt: IsNull() },
    });
    return row ? ProductMapper.toDomain(row) : null;
  }

  async list(
    tenantId: TenantId,
    params: ProductListParams,
  ): Promise<PaginatedResult<Product>> {
    const [rows, total] = await this.repository.findAndCount({
      where: { tenantId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    });

    return {
      data: rows.map((row) => ProductMapper.toDomain(row)),
      meta: { page: params.page, limit: params.limit, total },
    };
  }
}
