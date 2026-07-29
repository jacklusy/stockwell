import {
  asLocationId,
  asTenantId,
  asWarehouseId,
  type LocationId,
  type TenantId,
  type WarehouseId,
} from '@/shared/domain/branded-ids';
import { Entity } from '@/shared/domain/entity';

export class Location extends Entity<LocationId> {
  private constructor(
    id: LocationId,
    private readonly _tenantId: TenantId,
    private readonly _warehouseId: WarehouseId,
    private readonly _code: string,
    private _zone: string | null,
    private _isPickable: boolean,
    public readonly createdAt: Date,
    private _updatedAt: Date,
    private _deletedAt: Date | null,
  ) {
    super(id);
  }

  static create(params: {
    id: string;
    tenantId: string;
    warehouseId: string;
    code: string;
    zone?: string | null;
    isPickable?: boolean;
    now: Date;
  }): Location {
    const code = params.code.trim();
    if (code.length < 1 || code.length > 64) {
      throw new Error('Location code must be between 1 and 64 characters');
    }
    const zone = params.zone?.trim() || null;
    if (zone !== null && zone.length > 64) {
      throw new Error('Zone must be at most 64 characters');
    }

    return new Location(
      asLocationId(params.id),
      asTenantId(params.tenantId),
      asWarehouseId(params.warehouseId),
      code,
      zone,
      params.isPickable ?? true,
      params.now,
      params.now,
      null,
    );
  }

  static reconstitute(params: {
    id: string;
    tenantId: string;
    warehouseId: string;
    code: string;
    zone: string | null;
    isPickable: boolean;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }): Location {
    return new Location(
      asLocationId(params.id),
      asTenantId(params.tenantId),
      asWarehouseId(params.warehouseId),
      params.code,
      params.zone,
      params.isPickable,
      params.createdAt,
      params.updatedAt,
      params.deletedAt,
    );
  }

  get tenantId(): TenantId {
    return this._tenantId;
  }

  get warehouseId(): WarehouseId {
    return this._warehouseId;
  }

  get code(): string {
    return this._code;
  }

  get zone(): string | null {
    return this._zone;
  }

  get isPickable(): boolean {
    return this._isPickable;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  get deletedAt(): Date | null {
    return this._deletedAt;
  }
}
