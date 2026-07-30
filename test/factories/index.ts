import { Product } from '@/modules/catalogue/domain/entities/product.entity';
import { Membership } from '@/modules/identity/domain/entities/membership.entity';
import { Tenant } from '@/modules/identity/domain/entities/tenant.entity';
import { User } from '@/modules/identity/domain/entities/user.entity';
import type { MembershipRoleName } from '@/modules/identity/domain/value-objects/membership-role.vo';
import { Location } from '@/modules/warehousing/domain/entities/location.entity';
import { Warehouse } from '@/modules/warehousing/domain/entities/warehouse.entity';

export function buildTenant(params: {
  id: string;
  name: string;
  slug: string;
  now: Date;
}): Tenant {
  return Tenant.create(params);
}

export function buildUser(params: {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  now: Date;
}): User {
  return User.create(params);
}

export function buildMembership(params: {
  id: string;
  tenantId: string;
  userId: string;
  role: MembershipRoleName;
  now: Date;
}): Membership {
  return Membership.create(params);
}

export function buildWarehouse(params: {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  now: Date;
}): Warehouse {
  return Warehouse.create(params);
}

export function buildLocation(params: {
  id: string;
  tenantId: string;
  warehouseId: string;
  code: string;
  now: Date;
}): Location {
  return Location.create(params);
}

export function buildProduct(params: {
  id: string;
  tenantId: string;
  sku: string;
  name: string;
  unitOfMeasure?: 'EACH' | 'KG' | 'LITRE' | 'METRE';
  reorderPoint?: number | null;
  now: Date;
}): Product {
  return Product.create({
    id: params.id,
    tenantId: params.tenantId,
    sku: params.sku,
    name: params.name,
    unitOfMeasure: params.unitOfMeasure ?? 'EACH',
    reorderPoint: params.reorderPoint ?? null,
    now: params.now,
  });
}
