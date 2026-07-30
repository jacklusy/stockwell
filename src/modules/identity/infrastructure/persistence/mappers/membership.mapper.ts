import { Membership as MembershipEntity } from '@/modules/identity/domain/entities/membership.entity';
import type { Membership } from '@/modules/identity/domain/entities/membership.entity';

import { MembershipOrmEntity } from '../entities/membership.orm-entity';

export class MembershipMapper {
  static toDomain(orm: MembershipOrmEntity): Membership {
    return MembershipEntity.reconstitute({
      id: orm.id,
      tenantId: orm.tenantId,
      userId: orm.userId,
      role: orm.role,
      isActive: orm.isActive,
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
    });
  }

  static toOrm(domain: Membership): MembershipOrmEntity {
    const orm = new MembershipOrmEntity();
    orm.id = domain.id;
    orm.tenantId = domain.tenantId;
    orm.userId = domain.userId;
    orm.role = domain.role.value;
    orm.isActive = domain.isActive;
    orm.createdAt = domain.createdAt;
    orm.updatedAt = domain.updatedAt;
    return orm;
  }
}
