import { NotFoundError } from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId, asUserId } from '@/shared/domain/branded-ids';

import {
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '@/modules/identity/domain/repositories/membership.repository';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '@/modules/identity/domain/repositories/user.repository';

export type GetMeInput = {
  readonly tenantId: string;
  readonly userId: string;
};

export type GetMeOutput = {
  readonly userId: string;
  readonly tenantId: string;
  readonly email: string;
  readonly role: string;
  readonly fullName: string;
};

export class GetMeUseCase implements UseCase<GetMeInput, GetMeOutput> {
  constructor(
    private readonly users: UserRepository,
    private readonly memberships: MembershipRepository,
  ) {}

  static inject = [USER_REPOSITORY, MEMBERSHIP_REPOSITORY] as const;

  async execute(input: GetMeInput): Promise<GetMeOutput> {
    const tenantId = asTenantId(input.tenantId);
    const userId = asUserId(input.userId);

    const membership = await this.memberships.findByTenantAndUser(tenantId, userId);
    if (!membership) {
      throw new NotFoundError('Resource not found');
    }

    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundError('Resource not found');
    }

    return {
      userId: user.id,
      tenantId: membership.tenantId,
      email: user.email.value,
      role: membership.role.value,
      fullName: user.fullName,
    };
  }
}
