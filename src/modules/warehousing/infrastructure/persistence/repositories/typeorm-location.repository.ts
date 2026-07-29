import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type Repository } from 'typeorm';

import type { LocationId, TenantId, WarehouseId } from '@/shared/domain/branded-ids';
import type { PaginatedResult } from '@/shared/domain/pagination';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type { Location } from '@/modules/warehousing/domain/entities/location.entity';
import type {
  LocationListParams,
  LocationRepository,
} from '@/modules/warehousing/domain/repositories/location.repository';

import { LocationOrmEntity } from '../entities/location.orm-entity';
import { LocationMapper } from '../mappers/location.mapper';

@Injectable()
export class TypeOrmLocationRepository implements LocationRepository {
  constructor(
    @InjectRepository(LocationOrmEntity)
    private readonly repo: Repository<LocationOrmEntity>,
  ) {}

  private get repository(): Repository<LocationOrmEntity> {
    return getCurrentEntityManager()?.getRepository(LocationOrmEntity) ?? this.repo;
  }

  async save(tenantId: TenantId, location: Location): Promise<void> {
    if (location.tenantId !== tenantId) {
      throw new Error('Tenant mismatch when saving location');
    }
    await this.repository.save(LocationMapper.toOrm(location));
  }

  async findById(tenantId: TenantId, id: LocationId): Promise<Location | null> {
    const row = await this.repository.findOne({
      where: { id, tenantId, deletedAt: IsNull() },
    });
    return row ? LocationMapper.toDomain(row) : null;
  }

  async findByWarehouseAndCode(
    tenantId: TenantId,
    warehouseId: WarehouseId,
    code: string,
  ): Promise<Location | null> {
    const row = await this.repository.findOne({
      where: {
        tenantId,
        warehouseId,
        code: code.trim(),
        deletedAt: IsNull(),
      },
    });
    return row ? LocationMapper.toDomain(row) : null;
  }

  async listByWarehouse(
    tenantId: TenantId,
    warehouseId: WarehouseId,
    params: LocationListParams,
  ): Promise<PaginatedResult<Location>> {
    const [rows, total] = await this.repository.findAndCount({
      where: { tenantId, warehouseId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    });

    return {
      data: rows.map((row) => LocationMapper.toDomain(row)),
      meta: { page: params.page, limit: params.limit, total },
    };
  }
}
