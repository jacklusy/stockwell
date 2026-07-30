import { Membership } from '../entities/membership.entity';
import { InvalidMembershipRoleError } from '../errors/invalid-membership-role.error';
import { InvalidRoleTransitionError } from '../errors/invalid-role-transition.error';

import { MembershipRole, isMembershipRole, roleRank } from './membership-role.vo';

describe('MembershipRole transitions', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');

  it('allows transitioning between defined roles', () => {
    const membership = Membership.create({
      id: '01900000-0000-7000-8000-000000000001',
      tenantId: '01900000-0000-7000-8000-000000000002',
      userId: '01900000-0000-7000-8000-000000000003',
      role: 'VIEWER',
      now,
    });

    membership.changeRole(MembershipRole.create('OPERATOR'), now, 1);
    expect(membership.role.value).toBe('OPERATOR');
  });

  it('rejects demoting the last active OWNER', () => {
    const membership = Membership.create({
      id: '01900000-0000-7000-8000-000000000001',
      tenantId: '01900000-0000-7000-8000-000000000002',
      userId: '01900000-0000-7000-8000-000000000003',
      role: 'OWNER',
      now,
    });

    expect(() => membership.changeRole(MembershipRole.create('MANAGER'), now, 1)).toThrow(
      InvalidRoleTransitionError,
    );
  });

  it('allows demoting an OWNER when another active OWNER remains', () => {
    const membership = Membership.create({
      id: '01900000-0000-7000-8000-000000000001',
      tenantId: '01900000-0000-7000-8000-000000000002',
      userId: '01900000-0000-7000-8000-000000000003',
      role: 'OWNER',
      now,
    });

    membership.changeRole(MembershipRole.create('MANAGER'), now, 2);
    expect(membership.role.value).toBe('MANAGER');
  });

  it('exposes rank helpers and rejects invalid roles', () => {
    expect(isMembershipRole('OWNER')).toBe(true);
    expect(isMembershipRole('NOPE')).toBe(false);
    expect(roleRank('OWNER')).toBeGreaterThan(roleRank('VIEWER'));
    expect(MembershipRole.owner().value).toBe('OWNER');
    expect(MembershipRole.owner().isAtLeast('MANAGER')).toBe(true);
    expect(() => MembershipRole.create('NOPE')).toThrow(InvalidMembershipRoleError);
  });
});
