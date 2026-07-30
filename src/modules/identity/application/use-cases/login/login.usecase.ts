import {
  CLOCK,
  TRANSACTION_MANAGER,
  type Clock,
  type TransactionManager,
} from '@/shared/application';
import { UnauthorizedError } from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId } from '@/shared/domain/branded-ids';

import {
  PASSWORD_HASHER,
  type PasswordHasher,
} from '@/modules/identity/application/ports/password-hasher.port';
import {
  TOKEN_SERVICE,
  type TokenService,
} from '@/modules/identity/application/ports/token-service.port';
import {
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '@/modules/identity/domain/repositories/membership.repository';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '@/modules/identity/domain/repositories/user.repository';

import type { LoginInput } from './login.input';
import type { LoginOutput } from './login.output';

const GENERIC_AUTH_FAILURE = 'Invalid email or password';

export class LoginUseCase implements UseCase<LoginInput, LoginOutput> {
  constructor(
    private readonly users: UserRepository,
    private readonly memberships: MembershipRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly tx: TransactionManager,
    private readonly clock: Clock,
  ) {}

  static inject = [
    USER_REPOSITORY,
    MEMBERSHIP_REPOSITORY,
    PASSWORD_HASHER,
    TOKEN_SERVICE,
    TRANSACTION_MANAGER,
    CLOCK,
  ] as const;

  async execute(input: LoginInput): Promise<LoginOutput> {
    return this.tx.runInTransaction(async () => {
      const user = await this.users.findByEmail(input.email);

      // Constant-ish path: always verify against something so timing is less revealing.
      const hashToCheck =
        user?.passwordHash ??
        '$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

      const passwordOk = await this.passwordHasher.verify(hashToCheck, input.password);

      if (!user || !user.isActive || !passwordOk) {
        throw new UnauthorizedError(GENERIC_AUTH_FAILURE);
      }

      const memberships = await this.memberships.findActiveByUserId(user.id);
      let membership = memberships[0];

      if (input.tenantId !== undefined) {
        const requestedTenantId = asTenantId(input.tenantId);
        membership = memberships.find((item) => item.tenantId === requestedTenantId);
      }

      if (!membership) {
        throw new UnauthorizedError(GENERIC_AUTH_FAILURE);
      }

      user.recordLogin(this.clock.now());
      await this.users.save(user);

      const issued = await this.tokens.issueTokens({
        sub: user.id,
        tenantId: membership.tenantId,
        role: membership.role.value,
        email: user.email.value,
      });

      return {
        userId: user.id,
        tenantId: membership.tenantId,
        email: user.email.value,
        role: membership.role.value,
        accessToken: issued.accessToken,
        refreshToken: issued.refreshToken,
        accessExpiresInSeconds: issued.accessExpiresInSeconds,
      };
    });
  }
}
