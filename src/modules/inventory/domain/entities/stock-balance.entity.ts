import { AggregateRoot } from '@/shared/domain/aggregate-root';
import {
  asLocationId,
  asProductId,
  asStockBalanceId,
  asTenantId,
  type LocationId,
  type ProductId,
  type StockBalanceId,
  type TenantId,
} from '@/shared/domain/branded-ids';

import {
  AdjustmentReasonRequiredError,
  InsufficientStockError,
  ReservationExceedsAvailableError,
} from '../errors/inventory.errors';
import { StockAdjustedEvent } from '../events/stock-adjusted.event';
import { MovementType, type MovementTypeName } from '../value-objects/movement-type.vo';
import { Quantity } from '../value-objects/quantity.vo';

export type StockMovementDraft = {
  readonly type: MovementTypeName;
  readonly quantityDelta: number;
  readonly resultingQuantity: number;
  readonly reason: string | null;
};

/**
 * Inventory aggregate root: stock for one product at one location.
 * Invariants: onHand >= 0, reserved >= 0, reserved <= onHand.
 */
export class StockBalance extends AggregateRoot<StockBalanceId> {
  private constructor(
    id: StockBalanceId,
    private readonly _tenantId: TenantId,
    private readonly _productId: ProductId,
    private readonly _locationId: LocationId,
    private _onHand: Quantity,
    private _reserved: Quantity,
    private _version: number,
    public readonly createdAt: Date,
    private _updatedAt: Date,
    private readonly _pendingMovements: StockMovementDraft[] = [],
  ) {
    super(id);
  }

  static create(params: {
    id: string;
    tenantId: string;
    productId: string;
    locationId: string;
    now: Date;
  }): StockBalance {
    return new StockBalance(
      asStockBalanceId(params.id),
      asTenantId(params.tenantId),
      asProductId(params.productId),
      asLocationId(params.locationId),
      Quantity.zero(),
      Quantity.zero(),
      1,
      params.now,
      params.now,
    );
  }

  static reconstitute(params: {
    id: string;
    tenantId: string;
    productId: string;
    locationId: string;
    onHandQuantity: number;
    reservedQuantity: number;
    version: number;
    createdAt: Date;
    updatedAt: Date;
  }): StockBalance {
    return new StockBalance(
      asStockBalanceId(params.id),
      asTenantId(params.tenantId),
      asProductId(params.productId),
      asLocationId(params.locationId),
      Quantity.of(params.onHandQuantity),
      Quantity.of(params.reservedQuantity),
      params.version,
      params.createdAt,
      params.updatedAt,
    );
  }

  get tenantId(): TenantId {
    return this._tenantId;
  }

  get productId(): ProductId {
    return this._productId;
  }

  get locationId(): LocationId {
    return this._locationId;
  }

  get onHand(): Quantity {
    return this._onHand;
  }

  get reserved(): Quantity {
    return this._reserved;
  }

  get available(): Quantity {
    return this._onHand.subtract(this._reserved);
  }

  get version(): number {
    return this._version;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  pullPendingMovements(): readonly StockMovementDraft[] {
    const drafts = [...this._pendingMovements];
    this._pendingMovements.length = 0;
    return drafts;
  }

  receive(quantity: Quantity, now: Date): void {
    this.applyDelta(quantity.value, MovementType.create('RECEIPT'), null, now);
  }

  issue(quantity: Quantity, now: Date): void {
    if (quantity.isGreaterThan(this.available)) {
      throw new InsufficientStockError();
    }
    this.applyDelta(-quantity.value, MovementType.create('ISSUE'), null, now);
  }

  /**
   * Absolute adjustment to a target on-hand quantity.
   * Reason is mandatory — adjustments are the audit-sensitive path.
   */
  adjust(targetOnHand: Quantity, reason: string, now: Date): void {
    const trimmed = reason.trim();
    if (trimmed.length === 0) {
      throw new AdjustmentReasonRequiredError();
    }
    const delta = targetOnHand.value - this._onHand.value;
    if (delta === 0) {
      return;
    }
    if (targetOnHand.isLessThan(this._reserved)) {
      throw new ReservationExceedsAvailableError();
    }
    this.applyDelta(delta, MovementType.create('ADJUSTMENT'), trimmed, now);
  }

  private applyDelta(
    delta: number,
    type: MovementType,
    reason: string | null,
    now: Date,
  ): void {
    const nextOnHand = Quantity.of(this._onHand.value + delta);
    if (this._reserved.isGreaterThan(nextOnHand)) {
      throw new ReservationExceedsAvailableError();
    }

    this._onHand = nextOnHand;
    this._version += 1;
    this._updatedAt = now;
    this._pendingMovements.push({
      type: type.value,
      quantityDelta: delta,
      resultingQuantity: nextOnHand.value,
      reason,
    });
    this.addDomainEvent(
      new StockAdjustedEvent(
        this.id,
        this._tenantId,
        this._productId,
        this._locationId,
        type.value,
        delta,
        nextOnHand.value,
        now,
      ),
    );
  }
}
