import { Location as LocationEntity } from '@/modules/warehousing/domain/entities/location.entity';
import type { Location } from '@/modules/warehousing/domain/entities/location.entity';

import { LocationOrmEntity } from '../entities/location.orm-entity';

export class LocationMapper {
  static toDomain(orm: LocationOrmEntity): Location {
    return LocationEntity.reconstitute({
      id: orm.id,
      tenantId: orm.tenantId,
      warehouseId: orm.warehouseId,
      code: orm.code,
      zone: orm.zone,
      isPickable: orm.isPickable,
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
      deletedAt: orm.deletedAt,
    });
  }

  static toOrm(domain: Location): LocationOrmEntity {
    const orm = new LocationOrmEntity();
    orm.id = domain.id;
    orm.tenantId = domain.tenantId;
    orm.warehouseId = domain.warehouseId;
    orm.code = domain.code;
    orm.zone = domain.zone;
    orm.isPickable = domain.isPickable;
    orm.createdAt = domain.createdAt;
    orm.updatedAt = domain.updatedAt;
    orm.createdBy = null;
    orm.updatedBy = null;
    orm.deletedAt = domain.deletedAt;
    return orm;
  }
}
