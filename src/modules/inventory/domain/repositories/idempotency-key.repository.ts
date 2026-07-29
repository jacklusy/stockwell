import type { TenantId } from '@/shared/domain/branded-ids';

export const IDEMPOTENCY_KEY_REPOSITORY = Symbol('IDEMPOTENCY_KEY_REPOSITORY');

export type IdempotencyKeyState = 'IN_PROGRESS' | 'COMPLETED';

export type IdempotencyKeyRecord = {
  readonly id: string;
  readonly tenantId: TenantId;
  readonly key: string;
  readonly endpoint: string;
  readonly requestHash: string;
  readonly responseStatus: number | null;
  readonly responseBody: object | null;
  readonly state: IdempotencyKeyState;
  readonly expiresAt: Date;
  readonly createdAt: Date;
};

export type ClaimIdempotencyResult =
  | { readonly kind: 'acquired'; readonly record: IdempotencyKeyRecord }
  | { readonly kind: 'replay'; readonly record: IdempotencyKeyRecord }
  | { readonly kind: 'in_progress'; readonly record: IdempotencyKeyRecord }
  | { readonly kind: 'conflict'; readonly record: IdempotencyKeyRecord };

export interface IdempotencyKeyRepository {
  claim(
    tenantId: TenantId,
    params: {
      id: string;
      key: string;
      endpoint: string;
      requestHash: string;
      expiresAt: Date;
      createdAt: Date;
    },
  ): Promise<ClaimIdempotencyResult>;

  complete(
    tenantId: TenantId,
    id: string,
    responseStatus: number,
    responseBody: object,
  ): Promise<void>;
}
