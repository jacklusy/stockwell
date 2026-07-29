import type { WarehouseAddress } from '@/modules/warehousing/domain/entities/warehouse.entity';

export type CreateWarehouseOutput = {
  readonly id: string;
  readonly tenantId: string;
  readonly code: string;
  readonly name: string;
  readonly address: WarehouseAddress | null;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
};
