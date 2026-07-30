import type { TenantId, UserId } from '@/shared/domain/branded-ids';

import type { Membership } from '../entities/membership.entity';

export const MEMBERSHIP_REPOSITORY = Symbol('MEMBERSHIP_REPOSITORY');

export interface MembershipRepository {
  /** Every method takes TenantId first — tenant isolation is non-negotiable. */
  save(tenantId: TenantId, membership: Membership): Promise<void>;
  findByTenantAndUser(tenantId: TenantId, userId: UserId): Promise<Membership | null>;
  findById(tenantId: TenantId, membershipId: string): Promise<Membership | null>;
  listByTenant(tenantId: TenantId): Promise<Membership[]>;
  countActiveOwners(tenantId: TenantId): Promise<number>;
  findActiveByUserId(userId: UserId): Promise<Membership[]>;
}
