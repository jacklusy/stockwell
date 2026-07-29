import { normalizePagination } from '@/shared/application/pagination';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId } from '@/shared/domain/branded-ids';

import type { WarehouseAddress } from '@/modules/warehousing/domain/entities/warehouse.entity';
import {
  WAREHOUSE_REPOSITORY,
  type WarehouseRepository,
} from '@/modules/warehousing/domain/repositories/warehouse.repository';

export type ListWarehousesInput = {
  readonly tenantId: string;
  readonly page?: number;
  readonly limit?: number;
};

export type ListWarehousesOutput = {
  readonly data: ReadonlyArray<{
    id: string;
    tenantId: string;
    code: string;
    name: string;
    address: WarehouseAddress | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  }>;
  readonly meta: {
    page: number;
    limit: number;
    total: number;
  };
};

export class ListWarehousesUseCase
  implements UseCase<ListWarehousesInput, ListWarehousesOutput>
{
  constructor(private readonly warehouses: WarehouseRepository) {}

  static inject = [WAREHOUSE_REPOSITORY] as const;

  async execute(input: ListWarehousesInput): Promise<ListWarehousesOutput> {
    const { page, limit } = normalizePagination(input);
    const result = await this.warehouses.list(asTenantId(input.tenantId), { page, limit });

    return {
      data: result.data.map((warehouse) => ({
        id: warehouse.id,
        tenantId: warehouse.tenantId,
        code: warehouse.code,
        name: warehouse.name,
        address: warehouse.address,
        isActive: warehouse.isActive,
        createdAt: warehouse.createdAt.toISOString(),
        updatedAt: warehouse.updatedAt.toISOString(),
      })),
      meta: result.meta,
    };
  }
}
