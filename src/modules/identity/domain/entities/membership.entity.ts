import { asTenantId, asUserId, type TenantId, type UserId } from '@/shared/domain/branded-ids';
import { Entity } from '@/shared/domain/entity';

import { InvalidRoleTransitionError } from '../errors/invalid-role-transition.error';
import { MembershipRole, type MembershipRoleName } from '../value-objects/membership-role.vo';

export type MembershipId = string & { readonly __brand: 'MembershipId' };

export function asMembershipId(value: string): MembershipId {
  return value as MembershipId;
}

export class Membership extends Entity<MembershipId> {
  private constructor(
    id: MembershipId,
    private readonly _tenantId: TenantId,
    private readonly _userId: UserId,
    private _role: MembershipRole,
    private _isActive: boolean,
    public readonly createdAt: Date,
    private _updatedAt: Date,
  ) {
    super(id);
  }

  static create(params: {
    id: string;
    tenantId: string;
    userId: string;
    role: MembershipRoleName;
    now: Date;
  }): Membership {
    return new Membership(
      asMembershipId(params.id),
      asTenantId(params.tenantId),
      asUserId(params.userId),
      MembershipRole.create(params.role),
      true,
      params.now,
      params.now,
    );
  }

  static reconstitute(params: {
    id: string;
    tenantId: string;
    userId: string;
    role: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): Membership {
    return new Membership(
      asMembershipId(params.id),
      asTenantId(params.tenantId),
      asUserId(params.userId),
      MembershipRole.create(params.role),
      params.isActive,
      params.createdAt,
      params.updatedAt,
    );
  }

  get tenantId(): TenantId {
    return this._tenantId;
  }

  get userId(): UserId {
    return this._userId;
  }

  get role(): MembershipRole {
    return this._role;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  changeRole(next: MembershipRole, now: Date, activeOwnerCount: number): void {
    if (this._role.value === 'OWNER' && next.value !== 'OWNER' && activeOwnerCount <= 1) {
      throw new InvalidRoleTransitionError('Cannot demote the last active OWNER of a tenant');
    }
    this._role = this._role.transitionTo(next);
    this._updatedAt = now;
  }

  deactivate(now: Date, activeOwnerCount: number): void {
    if (this._role.value === 'OWNER' && activeOwnerCount <= 1) {
      throw new InvalidRoleTransitionError('Cannot deactivate the last active OWNER of a tenant');
    }
    this._isActive = false;
    this._updatedAt = now;
  }
}
