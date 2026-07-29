import { NotFoundError } from '@/shared/application/errors/application-error';
import { normalizePagination } from '@/shared/application/pagination';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId, asWarehouseId } from '@/shared/domain/branded-ids';

import {
  LOCATION_REPOSITORY,
  type LocationRepository,
} from '@/modules/warehousing/domain/repositories/location.repository';
import {
  WAREHOUSE_REPOSITORY,
  type WarehouseRepository,
} from '@/modules/warehousing/domain/repositories/warehouse.repository';

export type ListLocationsInput = {
  readonly tenantId: string;
  readonly warehouseId: string;
  readonly page?: number;
  readonly limit?: number;
};

export type ListLocationsOutput = {
  readonly data: ReadonlyArray<{
    id: string;
    tenantId: string;
    warehouseId: string;
    code: string;
    zone: string | null;
    isPickable: boolean;
    createdAt: string;
    updatedAt: string;
  }>;
  readonly meta: {
    page: number;
    limit: number;
    total: number;
  };
};

export class ListLocationsUseCase implements UseCase<ListLocationsInput, ListLocationsOutput> {
  constructor(
    private readonly warehouses: WarehouseRepository,
    private readonly locations: LocationRepository,
  ) {}

  static inject = [WAREHOUSE_REPOSITORY, LOCATION_REPOSITORY] as const;

  async execute(input: ListLocationsInput): Promise<ListLocationsOutput> {
    const tenantId = asTenantId(input.tenantId);
    const warehouseId = asWarehouseId(input.warehouseId);

    const warehouse = await this.warehouses.findById(tenantId, warehouseId);
    if (!warehouse) {
      throw new NotFoundError('Warehouse not found');
    }

    const { page, limit } = normalizePagination(input);
    const result = await this.locations.listByWarehouse(tenantId, warehouseId, { page, limit });

    return {
      data: result.data.map((location) => ({
        id: location.id,
        tenantId: location.tenantId,
        warehouseId: location.warehouseId,
        code: location.code,
        zone: location.zone,
        isPickable: location.isPickable,
        createdAt: location.createdAt.toISOString(),
        updatedAt: location.updatedAt.toISOString(),
      })),
      meta: result.meta,
    };
  }
}
