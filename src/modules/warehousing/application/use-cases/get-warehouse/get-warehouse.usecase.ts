import { NotFoundError } from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId, asWarehouseId } from '@/shared/domain/branded-ids';

import type { WarehouseAddress } from '@/modules/warehousing/domain/entities/warehouse.entity';
import {
  WAREHOUSE_REPOSITORY,
  type WarehouseRepository,
} from '@/modules/warehousing/domain/repositories/warehouse.repository';

export type GetWarehouseInput = {
  readonly tenantId: string;
  readonly warehouseId: string;
};

export type GetWarehouseOutput = {
  readonly id: string;
  readonly tenantId: string;
  readonly code: string;
  readonly name: string;
  readonly address: WarehouseAddress | null;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export class GetWarehouseUseCase implements UseCase<GetWarehouseInput, GetWarehouseOutput> {
  constructor(private readonly warehouses: WarehouseRepository) {}

  static inject = [WAREHOUSE_REPOSITORY] as const;

  async execute(input: GetWarehouseInput): Promise<GetWarehouseOutput> {
    const warehouse = await this.warehouses.findById(
      asTenantId(input.tenantId),
      asWarehouseId(input.warehouseId),
    );
    if (!warehouse) {
      throw new NotFoundError('Warehouse not found');
    }

    return {
      id: warehouse.id,
      tenantId: warehouse.tenantId,
      code: warehouse.code,
      name: warehouse.name,
      address: warehouse.address,
      isActive: warehouse.isActive,
      createdAt: warehouse.createdAt.toISOString(),
      updatedAt: warehouse.updatedAt.toISOString(),
    };
  }
}
