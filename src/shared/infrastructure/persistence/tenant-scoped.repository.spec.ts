import { asTenantId } from '@/shared/domain/branded-ids';

import { TenantScopedRepository } from './tenant-scoped.repository';

class TestRepo extends TenantScopedRepository {
  where(tenantId: ReturnType<typeof asTenantId>, id: string) {
    return this.scopedWhere(tenantId, { id });
  }

  assert(tenantId: ReturnType<typeof asTenantId>, other: ReturnType<typeof asTenantId>) {
    this.assertSameTenant(tenantId, other, 'test');
  }
}

describe('TenantScopedRepository', () => {
  const repo = new TestRepo();
  const tenant = asTenantId('01900000-0000-7000-8000-0000000000a1');

  it('merges tenantId into where clauses', () => {
    expect(repo.where(tenant, 'x')).toEqual({ id: 'x', tenantId: tenant });
  });

  it('rejects tenant mismatches', () => {
    expect(() =>
      repo.assert(tenant, asTenantId('01900000-0000-7000-8000-0000000000b1')),
    ).toThrow(/Tenant mismatch/);
  });
});
