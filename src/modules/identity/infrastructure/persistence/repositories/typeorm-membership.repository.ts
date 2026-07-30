import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import type { TenantId, UserId } from '@/shared/domain/branded-ids';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type { Membership } from '@/modules/identity/domain/entities/membership.entity';
import type { MembershipRepository } from '@/modules/identity/domain/repositories/membership.repository';

import { MembershipOrmEntity } from '../entities/membership.orm-entity';
import { MembershipMapper } from '../mappers/membership.mapper';

@Injectable()
export class TypeOrmMembershipRepository implements MembershipRepository {
  constructor(
    @InjectRepository(MembershipOrmEntity)
    private readonly repo: Repository<MembershipOrmEntity>,
  ) {}

  private get repository(): Repository<MembershipOrmEntity> {
    return getCurrentEntityManager()?.getRepository(MembershipOrmEntity) ?? this.repo;
  }

  async save(tenantId: TenantId, membership: Membership): Promise<void> {
    if (membership.tenantId !== tenantId) {
      throw new Error('Tenant mismatch when saving membership');
    }
    await this.repository.save(MembershipMapper.toOrm(membership));
  }

  async findByTenantAndUser(tenantId: TenantId, userId: UserId): Promise<Membership | null> {
    const row = await this.repository.findOne({
      where: { tenantId, userId, isActive: true },
    });
    return row ? MembershipMapper.toDomain(row) : null;
  }

  async findById(tenantId: TenantId, membershipId: string): Promise<Membership | null> {
    const row = await this.repository.findOne({
      where: { id: membershipId, tenantId },
    });
    return row ? MembershipMapper.toDomain(row) : null;
  }

  async listByTenant(tenantId: TenantId): Promise<Membership[]> {
    const rows = await this.repository.find({ where: { tenantId } });
    return rows.map((row) => MembershipMapper.toDomain(row));
  }

  async countActiveOwners(tenantId: TenantId): Promise<number> {
    return this.repository.count({
      where: { tenantId, role: 'OWNER', isActive: true },
    });
  }

  async findActiveByUserId(userId: UserId): Promise<Membership[]> {
    const rows = await this.repository.find({
      where: { userId, isActive: true },
    });
    return rows.map((row) => MembershipMapper.toDomain(row));
  }
}
