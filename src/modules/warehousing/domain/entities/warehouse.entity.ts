import {
  asTenantId,
  asWarehouseId,
  type TenantId,
  type WarehouseId,
} from '@/shared/domain/branded-ids';
import { Entity } from '@/shared/domain/entity';

export type WarehouseAddress = Readonly<Record<string, string>>;

export class Warehouse extends Entity<WarehouseId> {
  private constructor(
    id: WarehouseId,
    private readonly _tenantId: TenantId,
    private readonly _code: string,
    private _name: string,
    private _address: WarehouseAddress | null,
    private _isActive: boolean,
    public readonly createdAt: Date,
    private _updatedAt: Date,
    private _deletedAt: Date | null,
  ) {
    super(id);
  }

  static create(params: {
    id: string;
    tenantId: string;
    code: string;
    name: string;
    address?: WarehouseAddress | null;
    now: Date;
  }): Warehouse {
    const code = params.code.trim();
    const name = params.name.trim();
    if (code.length < 1 || code.length > 64) {
      throw new Error('Warehouse code must be between 1 and 64 characters');
    }
    if (name.length < 1 || name.length > 200) {
      throw new Error('Warehouse name must be between 1 and 200 characters');
    }

    return new Warehouse(
      asWarehouseId(params.id),
      asTenantId(params.tenantId),
      code,
      name,
      params.address ?? null,
      true,
      params.now,
      params.now,
      null,
    );
  }

  static reconstitute(params: {
    id: string;
    tenantId: string;
    code: string;
    name: string;
    address: WarehouseAddress | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }): Warehouse {
    return new Warehouse(
      asWarehouseId(params.id),
      asTenantId(params.tenantId),
      params.code,
      params.name,
      params.address,
      params.isActive,
      params.createdAt,
      params.updatedAt,
      params.deletedAt,
    );
  }

  get tenantId(): TenantId {
    return this._tenantId;
  }

  get code(): string {
    return this._code;
  }

  get name(): string {
    return this._name;
  }

  get address(): WarehouseAddress | null {
    return this._address;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  get deletedAt(): Date | null {
    return this._deletedAt;
  }
}
