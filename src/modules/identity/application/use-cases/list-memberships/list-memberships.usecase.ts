import { NotFoundError } from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId } from '@/shared/domain/branded-ids';

import {
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '@/modules/identity/domain/repositories/membership.repository';

export type ListMembershipsInput = {
  readonly tenantId: string;
  /** Path param — must equal the JWT tenant or we return 404. */
  readonly requestedTenantId: string;
};

export type ListMembershipsOutput = {
  readonly data: ReadonlyArray<{
    id: string;
    userId: string;
    role: string;
    isActive: boolean;
  }>;
};

export class ListMembershipsUseCase implements UseCase<
  ListMembershipsInput,
  ListMembershipsOutput
> {
  constructor(private readonly memberships: MembershipRepository) {}

  static inject = [MEMBERSHIP_REPOSITORY] as const;

  async execute(input: ListMembershipsInput): Promise<ListMembershipsOutput> {
    if (input.requestedTenantId !== input.tenantId) {
      throw new NotFoundError('Resource not found');
    }

    const rows = await this.memberships.listByTenant(asTenantId(input.tenantId));
    return {
      data: rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        role: row.role.value,
        isActive: row.isActive,
      })),
    };
  }
}
