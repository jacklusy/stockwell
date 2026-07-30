import { MembershipRole } from '../value-objects/membership-role.vo';

import { Membership } from './membership.entity';

describe('Membership', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const later = new Date('2026-01-02T00:00:00.000Z');

  const base = () =>
    Membership.create({
      id: '01900000-0000-7000-8000-0000000000c1',
      tenantId: '01900000-0000-7000-8000-0000000000a1',
      userId: '01900000-0000-7000-8000-0000000000b1',
      role: 'OWNER',
      now,
    });

  it('creates an active membership', () => {
    const m = base();
    expect(m.isActive).toBe(true);
    expect(m.role.value).toBe('OWNER');
    expect(m.tenantId).toBe('01900000-0000-7000-8000-0000000000a1');
    expect(m.userId).toBe('01900000-0000-7000-8000-0000000000b1');
  });

  it('allows demoting OWNER when another owner remains', () => {
    const m = base();
    m.changeRole(MembershipRole.create('MANAGER'), later, 2);
    expect(m.role.value).toBe('MANAGER');
    expect(m.updatedAt).toEqual(later);
  });

  it('rejects demoting the last OWNER', () => {
    const m = base();
    expect(() => m.changeRole(MembershipRole.create('VIEWER'), later, 1)).toThrow(
      /last active OWNER/,
    );
  });

  it('deactivates non-last OWNER and rejects last OWNER', () => {
    const m = base();
    m.deactivate(later, 2);
    expect(m.isActive).toBe(false);

    const last = base();
    expect(() => last.deactivate(later, 1)).toThrow(/last active OWNER/);
  });

  it('reconstitutes', () => {
    const m = Membership.reconstitute({
      id: '01900000-0000-7000-8000-0000000000c1',
      tenantId: '01900000-0000-7000-8000-0000000000a1',
      userId: '01900000-0000-7000-8000-0000000000b1',
      role: 'VIEWER',
      isActive: false,
      createdAt: now,
      updatedAt: later,
    });
    expect(m.role.value).toBe('VIEWER');
    expect(m.isActive).toBe(false);
    expect(m.updatedAt).toEqual(later);
  });
});
