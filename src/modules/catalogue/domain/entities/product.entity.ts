import {
  asProductId,
  asTenantId,
  type ProductId,
  type TenantId,
} from '@/shared/domain/branded-ids';
import { Entity } from '@/shared/domain/entity';

export const UNIT_OF_MEASURE_VALUES = ['EACH', 'KG', 'LITRE', 'METRE'] as const;
export type UnitOfMeasure = (typeof UNIT_OF_MEASURE_VALUES)[number];

export function isUnitOfMeasure(value: string): value is UnitOfMeasure {
  return (UNIT_OF_MEASURE_VALUES as readonly string[]).includes(value);
}

export class Product extends Entity<ProductId> {
  private constructor(
    id: ProductId,
    private readonly _tenantId: TenantId,
    private readonly _sku: string,
    private _name: string,
    private _unitOfMeasure: UnitOfMeasure,
    private _reorderPoint: number | null,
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
    sku: string;
    name: string;
    unitOfMeasure: UnitOfMeasure;
    reorderPoint?: number | null;
    now: Date;
  }): Product {
    const sku = params.sku.trim();
    const name = params.name.trim();
    if (sku.length < 1 || sku.length > 64) {
      throw new Error('SKU must be between 1 and 64 characters');
    }
    if (name.length < 1 || name.length > 200) {
      throw new Error('Product name must be between 1 and 200 characters');
    }
    if (!isUnitOfMeasure(params.unitOfMeasure)) {
      throw new Error('Invalid unit of measure');
    }
    const reorderPoint = params.reorderPoint ?? null;
    if (reorderPoint !== null && (!Number.isFinite(reorderPoint) || reorderPoint < 0)) {
      throw new Error('Reorder point must be a non-negative number');
    }

    return new Product(
      asProductId(params.id),
      asTenantId(params.tenantId),
      sku,
      name,
      params.unitOfMeasure,
      reorderPoint,
      true,
      params.now,
      params.now,
      null,
    );
  }

  static reconstitute(params: {
    id: string;
    tenantId: string;
    sku: string;
    name: string;
    unitOfMeasure: string;
    reorderPoint: number | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }): Product {
    if (!isUnitOfMeasure(params.unitOfMeasure)) {
      throw new Error('Invalid unit of measure');
    }
    return new Product(
      asProductId(params.id),
      asTenantId(params.tenantId),
      params.sku,
      params.name,
      params.unitOfMeasure,
      params.reorderPoint,
      params.isActive,
      params.createdAt,
      params.updatedAt,
      params.deletedAt,
    );
  }

  get tenantId(): TenantId {
    return this._tenantId;
  }

  get sku(): string {
    return this._sku;
  }

  get name(): string {
    return this._name;
  }

  get unitOfMeasure(): UnitOfMeasure {
    return this._unitOfMeasure;
  }

  get reorderPoint(): number | null {
    return this._reorderPoint;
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
