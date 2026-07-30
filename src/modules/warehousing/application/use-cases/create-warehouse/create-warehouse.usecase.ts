import {
  CLOCK,
  ID_GENERATOR,
  type Clock,
  type IdGenerator,
} from '@/shared/application';
import { ConflictError } from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId } from '@/shared/domain/branded-ids';

import { Warehouse } from '@/modules/warehousing/domain/entities/warehouse.entity';
import {
  WAREHOUSE_REPOSITORY,
  type WarehouseRepository,
} from '@/modules/warehousing/domain/repositories/warehouse.repository';

import type { CreateWarehouseInput } from './create-warehouse.input';
import type { CreateWarehouseOutput } from './create-warehouse.output';

export class CreateWarehouseUseCase
  implements UseCase<CreateWarehouseInput, CreateWarehouseOutput>
{
  constructor(
    private readonly warehouses: WarehouseRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  static inject = [WAREHOUSE_REPOSITORY, CLOCK, ID_GENERATOR] as const;

  async execute(input: CreateWarehouseInput): Promise<CreateWarehouseOutput> {
    const tenantId = asTenantId(input.tenantId);
    const existing = await this.warehouses.findByCode(tenantId, input.code);
    if (existing) {
      throw new ConflictError('Warehouse code already exists', [
        { field: 'code', issue: 'already_taken' },
      ]);
    }

    const now = this.clock.now();
    const warehouse = Warehouse.create({
      id: this.ids.generate(),
      tenantId,
      code: input.code,
      name: input.name,
      address: input.address ?? null,
      now,
    });

    await this.warehouses.save(tenantId, warehouse);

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
