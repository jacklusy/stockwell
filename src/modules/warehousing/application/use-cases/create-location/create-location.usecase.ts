import {
  CLOCK,
  ID_GENERATOR,
  type Clock,
  type IdGenerator,
} from '@/shared/application';
import { ConflictError, NotFoundError } from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId, asWarehouseId } from '@/shared/domain/branded-ids';

import { Location } from '@/modules/warehousing/domain/entities/location.entity';
import {
  LOCATION_REPOSITORY,
  type LocationRepository,
} from '@/modules/warehousing/domain/repositories/location.repository';
import {
  WAREHOUSE_REPOSITORY,
  type WarehouseRepository,
} from '@/modules/warehousing/domain/repositories/warehouse.repository';

export type CreateLocationInput = {
  readonly tenantId: string;
  readonly warehouseId: string;
  readonly code: string;
  readonly zone?: string | null;
  readonly isPickable?: boolean;
};

export type CreateLocationOutput = {
  readonly id: string;
  readonly tenantId: string;
  readonly warehouseId: string;
  readonly code: string;
  readonly zone: string | null;
  readonly isPickable: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export class CreateLocationUseCase
  implements UseCase<CreateLocationInput, CreateLocationOutput>
{
  constructor(
    private readonly warehouses: WarehouseRepository,
    private readonly locations: LocationRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  static inject = [WAREHOUSE_REPOSITORY, LOCATION_REPOSITORY, CLOCK, ID_GENERATOR] as const;

  async execute(input: CreateLocationInput): Promise<CreateLocationOutput> {
    const tenantId = asTenantId(input.tenantId);
    const warehouseId = asWarehouseId(input.warehouseId);

    const warehouse = await this.warehouses.findById(tenantId, warehouseId);
    if (!warehouse) {
      throw new NotFoundError('Warehouse not found');
    }

    const existing = await this.locations.findByWarehouseAndCode(
      tenantId,
      warehouseId,
      input.code,
    );
    if (existing) {
      throw new ConflictError('Location code already exists in warehouse', [
        { field: 'code', issue: 'already_taken' },
      ]);
    }

    const now = this.clock.now();
    const location = Location.create({
      id: this.ids.generate(),
      tenantId,
      warehouseId,
      code: input.code,
      zone: input.zone ?? null,
      isPickable: input.isPickable ?? true,
      now,
    });

    await this.locations.save(tenantId, location);

    return {
      id: location.id,
      tenantId: location.tenantId,
      warehouseId: location.warehouseId,
      code: location.code,
      zone: location.zone,
      isPickable: location.isPickable,
      createdAt: location.createdAt.toISOString(),
      updatedAt: location.updatedAt.toISOString(),
    };
  }
}
