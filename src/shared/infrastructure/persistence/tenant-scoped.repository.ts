import type { TenantId } from '@/shared/domain/branded-ids';

/**
 * Defence-in-depth helper for TypeORM repositories (I-03).
 * Every query predicate must include tenantId — this keeps the requirement explicit.
 */
export abstract class TenantScopedRepository {
  protected scopedWhere<T extends object>(
    tenantId: TenantId,
    where: T,
  ): T & { readonly tenantId: TenantId } {
    if (!tenantId) {
      throw new Error('tenantId is required for tenant-scoped queries');
    }
    return { ...where, tenantId };
  }

  protected assertSameTenant(tenantId: TenantId, entityTenantId: TenantId, label: string): void {
    if (tenantId !== entityTenantId) {
      throw new Error(`Tenant mismatch when saving ${label}`);
    }
  }
}
