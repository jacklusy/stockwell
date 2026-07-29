import { ValueObject } from '@/shared/domain/value-object';

import { InvalidMembershipRoleError } from '../errors/invalid-membership-role.error';
import { InvalidRoleTransitionError } from '../errors/invalid-role-transition.error';

export const MEMBERSHIP_ROLES = ['OWNER', 'MANAGER', 'OPERATOR', 'VIEWER'] as const;

export type MembershipRoleName = (typeof MEMBERSHIP_ROLES)[number];

const ROLE_RANK: Record<MembershipRoleName, number> = {
  OWNER: 4,
  MANAGER: 3,
  OPERATOR: 2,
  VIEWER: 1,
};

export function isMembershipRole(value: string): value is MembershipRoleName {
  return (MEMBERSHIP_ROLES as readonly string[]).includes(value);
}

export function roleRank(role: MembershipRoleName): number {
  return ROLE_RANK[role];
}

type Props = { readonly value: MembershipRoleName };

/**
 * Role transitions: any role may change to any other role at the VO level.
 * Protecting the last OWNER is a Membership / use-case concern.
 */
export class MembershipRole extends ValueObject<Props> {
  private constructor(props: Props) {
    super(props);
  }

  static create(raw: string): MembershipRole {
    if (!isMembershipRole(raw)) {
      throw new InvalidMembershipRoleError();
    }
    return new MembershipRole({ value: raw });
  }

  static owner(): MembershipRole {
    return MembershipRole.create('OWNER');
  }

  get value(): MembershipRoleName {
    return this.props.value;
  }

  transitionTo(next: MembershipRole): MembershipRole {
    if (!isMembershipRole(next.value)) {
      throw new InvalidRoleTransitionError(
        `Cannot transition from ${this.value} to ${String(next.value)}`,
      );
    }
    return next;
  }

  isAtLeast(minimum: MembershipRoleName): boolean {
    return roleRank(this.value) >= roleRank(minimum);
  }
}
