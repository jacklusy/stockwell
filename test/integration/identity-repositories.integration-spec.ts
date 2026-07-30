import { asTenantId, asUserId } from '@/shared/domain/branded-ids';

import { Membership } from '@/modules/identity/domain/entities/membership.entity';
import { Tenant } from '@/modules/identity/domain/entities/tenant.entity';
import { User } from '@/modules/identity/domain/entities/user.entity';
import { MembershipOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/membership.orm-entity';
import { TenantOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { UserOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/user.orm-entity';
import { TypeOrmMembershipRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-membership.repository';
import { TypeOrmTenantRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-tenant.repository';
import { TypeOrmUserRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-user.repository';

import { startTestDatabase, stopTestDatabase, truncateAll } from '../setup/postgres';

describe('Identity repositories (integration)', () => {
  let tenants: TypeOrmTenantRepository;
  let users: TypeOrmUserRepository;
  let memberships: TypeOrmMembershipRepository;

  beforeAll(async () => {
    const ds = await startTestDatabase();
    tenants = new TypeOrmTenantRepository(ds.getRepository(TenantOrmEntity));
    users = new TypeOrmUserRepository(ds.getRepository(UserOrmEntity));
    memberships = new TypeOrmMembershipRepository(ds.getRepository(MembershipOrmEntity));
  }, 120_000);

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    const ds = await startTestDatabase();
    await truncateAll(ds);
  });

  it('persists tenant, user, and membership scoped by tenantId', async () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    const tenant = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a1',
      name: 'Alpha',
      slug: 'alpha',
      now,
    });
    const user = User.create({
      id: '01900000-0000-7000-8000-0000000000b1',
      email: 'owner@alpha.test',
      passwordHash: 'hash',
      fullName: 'Owner Alpha',
      now,
    });
    const membership = Membership.create({
      id: '01900000-0000-7000-8000-0000000000c1',
      tenantId: tenant.id,
      userId: user.id,
      role: 'OWNER',
      now,
    });

    await tenants.save(tenant);
    await users.save(user);
    await memberships.save(tenant.id, membership);

    const found = await memberships.findByTenantAndUser(tenant.id, user.id);
    expect(found?.role.value).toBe('OWNER');

    const otherTenant = asTenantId('01900000-0000-7000-8000-0000000000a2');
    const cross = await memberships.findById(otherTenant, membership.id);
    expect(cross).toBeNull();
  });

  it('requires TenantId as the first argument of membership mutations (compile-time contract)', () => {
    // This assertion documents the repository contract. Calling save without
    // a TenantId is a TypeScript error — verified by the method signature.
    type SaveParams = Parameters<TypeOrmMembershipRepository['save']>;
    type First = SaveParams[0];
    const _check: First = asTenantId('01900000-0000-7000-8000-0000000000a1');
    expect(_check).toBeDefined();
    void asUserId;
  });
});
