import { DomainEvent } from '@/shared/domain/domain-event';

import type { MovementTypeName } from '../value-objects/movement-type.vo';

export class StockAdjustedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly tenantId: string,
    public readonly productId: string,
    public readonly locationId: string,
    public readonly movementType: MovementTypeName,
    public readonly quantityDelta: number,
    public readonly resultingQuantity: number,
    occurredAt: Date,
  ) {
    super('stock.adjusted', aggregateId, occurredAt);
  }
}
