import { Warehouse as WarehouseEntity } from '@/modules/warehousing/domain/entities/warehouse.entity';
import type {
  Warehouse,
  WarehouseAddress,
} from '@/modules/warehousing/domain/entities/warehouse.entity';

import { WarehouseOrmEntity } from '../entities/warehouse.orm-entity';

function toAddress(value: Record<string, string> | null): WarehouseAddress | null {
  if (value === null) {
    return null;
  }
  return Object.freeze({ ...value });
}

export class WarehouseMapper {
  static toDomain(orm: WarehouseOrmEntity): Warehouse {
    return WarehouseEntity.reconstitute({
      id: orm.id,
      tenantId: orm.tenantId,
      code: orm.code,
      name: orm.name,
      address: toAddress(orm.address),
      isActive: orm.isActive,
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
      deletedAt: orm.deletedAt,
    });
  }

  static toOrm(domain: Warehouse): WarehouseOrmEntity {
    const orm = new WarehouseOrmEntity();
    orm.id = domain.id;
    orm.tenantId = domain.tenantId;
    orm.code = domain.code;
    orm.name = domain.name;
    orm.address = domain.address === null ? null : { ...domain.address };
    orm.isActive = domain.isActive;
    orm.createdAt = domain.createdAt;
    orm.updatedAt = domain.updatedAt;
    orm.createdBy = null;
    orm.updatedBy = null;
    orm.deletedAt = domain.deletedAt;
    return orm;
  }
}
