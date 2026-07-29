import type { WarehouseAddress } from '@/modules/warehousing/domain/entities/warehouse.entity';

export type CreateWarehouseInput = {
  readonly tenantId: string;
  readonly code: string;
  readonly name: string;
  readonly address?: WarehouseAddress | null;
};
