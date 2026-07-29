import {
  CLOCK,
  ID_GENERATOR,
  TRANSACTION_MANAGER,
  type Clock,
  type IdGenerator,
  type TransactionManager,
} from '@/shared/application';
import { ConflictError } from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';

import {
  PASSWORD_HASHER,
  type PasswordHasher,
} from '@/modules/identity/application/ports/password-hasher.port';
import {
  TOKEN_SERVICE,
  type TokenService,
} from '@/modules/identity/application/ports/token-service.port';
import { Membership } from '@/modules/identity/domain/entities/membership.entity';
import { Tenant } from '@/modules/identity/domain/entities/tenant.entity';
import { User } from '@/modules/identity/domain/entities/user.entity';
import {
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '@/modules/identity/domain/repositories/membership.repository';
import {
  TENANT_REPOSITORY,
  type TenantRepository,
} from '@/modules/identity/domain/repositories/tenant.repository';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '@/modules/identity/domain/repositories/user.repository';

import type { RegisterTenantInput } from './register-tenant.input';
import type { RegisterTenantOutput } from './register-tenant.output';

export class RegisterTenantUseCase implements UseCase<RegisterTenantInput, RegisterTenantOutput> {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly users: UserRepository,
    private readonly memberships: MembershipRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly tx: TransactionManager,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  static inject = [
    TENANT_REPOSITORY,
    USER_REPOSITORY,
    MEMBERSHIP_REPOSITORY,
    PASSWORD_HASHER,
    TOKEN_SERVICE,
    TRANSACTION_MANAGER,
    CLOCK,
    ID_GENERATOR,
  ] as const;

  async execute(input: RegisterTenantInput): Promise<RegisterTenantOutput> {
    return this.tx.runInTransaction(async () => {
      const existingEmail = await this.users.findByEmail(input.ownerEmail);
      if (existingEmail) {
        throw new ConflictError('Unable to register with the provided email', [
          { field: 'email', issue: 'already_registered' },
        ]);
      }

      const existingSlug = await this.tenants.findBySlug(input.tenantSlug);
      if (existingSlug) {
        throw new ConflictError('Tenant slug is already taken', [
          { field: 'tenantSlug', issue: 'already_taken' },
        ]);
      }

      const now = this.clock.now();
      const tenant = Tenant.create({
        id: this.ids.generate(),
        name: input.tenantName,
        slug: input.tenantSlug,
        now,
      });

      const passwordHash = await this.passwordHasher.hash(input.ownerPassword);
      const user = User.create({
        id: this.ids.generate(),
        email: input.ownerEmail,
        passwordHash,
        fullName: input.ownerFullName,
        now,
      });

      const membership = Membership.create({
        id: this.ids.generate(),
        tenantId: tenant.id,
        userId: user.id,
        role: 'OWNER',
        now,
      });

      await this.tenants.save(tenant);
      await this.users.save(user);
      await this.memberships.save(tenant.id, membership);

      const issued = await this.tokens.issueTokens({
        sub: user.id,
        tenantId: tenant.id,
        role: 'OWNER',
        email: user.email.value,
      });

      return {
        tenantId: tenant.id,
        tenantSlug: tenant.slug.value,
        userId: user.id,
        email: user.email.value,
        accessToken: issued.accessToken,
        refreshToken: issued.refreshToken,
        accessExpiresInSeconds: issued.accessExpiresInSeconds,
      };
    });
  }
}
