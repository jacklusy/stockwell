import type { LocationId, TenantId, WarehouseId } from '@/shared/domain/branded-ids';
import type { PaginatedResult } from '@/shared/domain/pagination';

import type { Location } from '../entities/location.entity';

export const LOCATION_REPOSITORY = Symbol('LOCATION_REPOSITORY');

export type LocationListParams = {
  readonly page: number;
  readonly limit: number;
};

export interface LocationRepository {
  save(tenantId: TenantId, location: Location): Promise<void>;
  findById(tenantId: TenantId, id: LocationId): Promise<Location | null>;
  findByWarehouseAndCode(
    tenantId: TenantId,
    warehouseId: WarehouseId,
    code: string,
  ): Promise<Location | null>;
  listByWarehouse(
    tenantId: TenantId,
    warehouseId: WarehouseId,
    params: LocationListParams,
  ): Promise<PaginatedResult<Location>>;
}
