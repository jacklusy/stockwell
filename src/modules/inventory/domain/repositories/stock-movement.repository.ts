import type { LocationId, ProductId, TenantId, UserId } from '@/shared/domain/branded-ids';

import type { MovementTypeName } from '../value-objects/movement-type.vo';

export const STOCK_MOVEMENT_REPOSITORY = Symbol('STOCK_MOVEMENT_REPOSITORY');

export type StockMovementRecord = {
  readonly id: string;
  readonly tenantId: TenantId;
  readonly productId: ProductId;
  readonly locationId: LocationId;
  readonly type: MovementTypeName;
  readonly quantityDelta: number;
  readonly resultingQuantity: number;
  readonly reason: string | null;
  readonly idempotencyKeyId: string | null;
  readonly linkedMovementId: string | null;
  readonly occurredAt: Date;
  readonly createdBy: UserId | null;
};

export interface StockMovementRepository {
  /** Append-only insert. Updates/deletes are blocked by a database trigger. */
  insert(tenantId: TenantId, movement: StockMovementRecord): Promise<void>;

  countByTenant(tenantId: TenantId): Promise<number>;
}
