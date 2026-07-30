import type { Tenant } from '@/modules/identity/domain/entities/tenant.entity';
import { Tenant as TenantEntity } from '@/modules/identity/domain/entities/tenant.entity';

import { TenantOrmEntity } from '../entities/tenant.orm-entity';

export class TenantMapper {
  static toDomain(orm: TenantOrmEntity): Tenant {
    return TenantEntity.reconstitute({
      id: orm.id,
      name: orm.name,
      slug: orm.slug,
      status: orm.status === 'suspended' ? 'suspended' : 'active',
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
    });
  }

  static toOrm(domain: Tenant): TenantOrmEntity {
    const orm = new TenantOrmEntity();
    orm.id = domain.id;
    orm.name = domain.name;
    orm.slug = domain.slug.value;
    orm.status = domain.status;
    orm.createdAt = domain.createdAt;
    orm.updatedAt = domain.updatedAt;
    return orm;
  }
}
