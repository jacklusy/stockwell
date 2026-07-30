import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type Repository } from 'typeorm';

import type { TenantId, WarehouseId } from '@/shared/domain/branded-ids';
import type { PaginatedResult } from '@/shared/domain/pagination';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type { Warehouse } from '@/modules/warehousing/domain/entities/warehouse.entity';
import type {
  WarehouseListParams,
  WarehouseRepository,
} from '@/modules/warehousing/domain/repositories/warehouse.repository';

import { WarehouseOrmEntity } from '../entities/warehouse.orm-entity';
import { WarehouseMapper } from '../mappers/warehouse.mapper';

@Injectable()
export class TypeOrmWarehouseRepository implements WarehouseRepository {
  constructor(
    @InjectRepository(WarehouseOrmEntity)
    private readonly repo: Repository<WarehouseOrmEntity>,
  ) {}

  private get repository(): Repository<WarehouseOrmEntity> {
    return getCurrentEntityManager()?.getRepository(WarehouseOrmEntity) ?? this.repo;
  }

  async save(tenantId: TenantId, warehouse: Warehouse): Promise<void> {
    if (warehouse.tenantId !== tenantId) {
      throw new Error('Tenant mismatch when saving warehouse');
    }
    await this.repository.save(WarehouseMapper.toOrm(warehouse));
  }

  async findById(tenantId: TenantId, id: WarehouseId): Promise<Warehouse | null> {
    const row = await this.repository.findOne({
      where: { id, tenantId, deletedAt: IsNull() },
    });
    return row ? WarehouseMapper.toDomain(row) : null;
  }

  async findByCode(tenantId: TenantId, code: string): Promise<Warehouse | null> {
    const row = await this.repository.findOne({
      where: { tenantId, code: code.trim(), deletedAt: IsNull() },
    });
    return row ? WarehouseMapper.toDomain(row) : null;
  }

  async list(
    tenantId: TenantId,
    params: WarehouseListParams,
  ): Promise<PaginatedResult<Warehouse>> {
    const [rows, total] = await this.repository.findAndCount({
      where: { tenantId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    });

    return {
      data: rows.map((row) => WarehouseMapper.toDomain(row)),
      meta: { page: params.page, limit: params.limit, total },
    };
  }
}
