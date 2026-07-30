import type { TenantId, WarehouseId } from '@/shared/domain/branded-ids';
import type { PaginatedResult } from '@/shared/domain/pagination';

import type { Warehouse } from '../entities/warehouse.entity';

export const WAREHOUSE_REPOSITORY = Symbol('WAREHOUSE_REPOSITORY');

export type WarehouseListParams = {
  readonly page: number;
  readonly limit: number;
};

export interface WarehouseRepository {
  save(tenantId: TenantId, warehouse: Warehouse): Promise<void>;
  findById(tenantId: TenantId, id: WarehouseId): Promise<Warehouse | null>;
  findByCode(tenantId: TenantId, code: string): Promise<Warehouse | null>;
  list(tenantId: TenantId, params: WarehouseListParams): Promise<PaginatedResult<Warehouse>>;
}
