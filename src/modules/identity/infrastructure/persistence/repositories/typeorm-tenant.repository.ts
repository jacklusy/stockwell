import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import type { TenantId } from '@/shared/domain/branded-ids';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type { Tenant } from '@/modules/identity/domain/entities/tenant.entity';
import type { TenantRepository } from '@/modules/identity/domain/repositories/tenant.repository';

import { TenantOrmEntity } from '../entities/tenant.orm-entity';
import { TenantMapper } from '../mappers/tenant.mapper';

@Injectable()
export class TypeOrmTenantRepository implements TenantRepository {
  constructor(
    @InjectRepository(TenantOrmEntity)
    private readonly repo: Repository<TenantOrmEntity>,
  ) {}

  private get repository(): Repository<TenantOrmEntity> {
    return getCurrentEntityManager()?.getRepository(TenantOrmEntity) ?? this.repo;
  }

  async save(tenant: Tenant): Promise<void> {
    await this.repository.save(TenantMapper.toOrm(tenant));
  }

  async findById(id: TenantId): Promise<Tenant | null> {
    const row = await this.repository.findOne({ where: { id } });
    return row ? TenantMapper.toDomain(row) : null;
  }

  async findBySlug(slug: string): Promise<Tenant | null> {
    const row = await this.repository.findOne({ where: { slug } });
    return row ? TenantMapper.toDomain(row) : null;
  }
}
