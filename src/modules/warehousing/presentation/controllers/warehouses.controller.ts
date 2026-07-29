import { Body, Controller, Get, Inject, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import {
  JwtAuthGuard,
  type AuthenticatedUser,
} from '@/modules/identity/presentation/guards/jwt-auth.guard';
import {
  PermissionsGuard,
  RequirePermissions,
} from '@/modules/identity/presentation/guards/permissions.guard';
import type { CreateLocationOutput } from '@/modules/warehousing/application/use-cases/create-location/create-location.usecase';
import { CreateLocationUseCase } from '@/modules/warehousing/application/use-cases/create-location/create-location.usecase';
import type { CreateWarehouseOutput } from '@/modules/warehousing/application/use-cases/create-warehouse/create-warehouse.output';
import { CreateWarehouseUseCase } from '@/modules/warehousing/application/use-cases/create-warehouse/create-warehouse.usecase';
import type { GetWarehouseOutput } from '@/modules/warehousing/application/use-cases/get-warehouse/get-warehouse.usecase';
import { GetWarehouseUseCase } from '@/modules/warehousing/application/use-cases/get-warehouse/get-warehouse.usecase';
import type { ListLocationsOutput } from '@/modules/warehousing/application/use-cases/list-locations/list-locations.usecase';
import { ListLocationsUseCase } from '@/modules/warehousing/application/use-cases/list-locations/list-locations.usecase';
import type { ListWarehousesOutput } from '@/modules/warehousing/application/use-cases/list-warehouses/list-warehouses.usecase';
import { ListWarehousesUseCase } from '@/modules/warehousing/application/use-cases/list-warehouses/list-warehouses.usecase';

import {
  CreateLocationRequestDto,
  CreateWarehouseRequestDto,
  ListLocationsQueryDto,
  ListLocationsResponseDto,
  ListWarehousesQueryDto,
  ListWarehousesResponseDto,
  LocationResponseDto,
  WarehouseResponseDto,
} from '../dto/warehousing.dto';

@ApiTags('warehouses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('warehouses')
export class WarehousesController {
  constructor(
    @Inject(CreateWarehouseUseCase)
    private readonly createWarehouse: CreateWarehouseUseCase,
    @Inject(GetWarehouseUseCase)
    private readonly getWarehouse: GetWarehouseUseCase,
    @Inject(ListWarehousesUseCase)
    private readonly listWarehouses: ListWarehousesUseCase,
    @Inject(CreateLocationUseCase)
    private readonly createLocation: CreateLocationUseCase,
    @Inject(ListLocationsUseCase)
    private readonly listLocations: ListLocationsUseCase,
  ) {}

  @Post()
  @RequirePermissions('warehouse:write')
  @ApiOperation({ summary: 'Create a warehouse' })
  @ApiResponse({ status: 201, type: WarehouseResponseDto })
  async create(
    @Body() body: CreateWarehouseRequestDto,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<CreateWarehouseOutput> {
    return this.createWarehouse.execute({
      tenantId: req.user.tenantId,
      code: body.code,
      name: body.name,
      address: body.address ?? null,
    });
  }

  @Get()
  @RequirePermissions('warehouse:read')
  @ApiOperation({ summary: 'List warehouses for the current tenant' })
  @ApiResponse({ status: 200, type: ListWarehousesResponseDto })
  async list(
    @Query() query: ListWarehousesQueryDto,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<ListWarehousesOutput> {
    return this.listWarehouses.execute({
      tenantId: req.user.tenantId,
      ...(query.page !== undefined ? { page: query.page } : {}),
      ...(query.limit !== undefined ? { limit: query.limit } : {}),
    });
  }

  @Post(':warehouseId/locations')
  @RequirePermissions('warehouse:write')
  @ApiOperation({ summary: 'Create a location under a warehouse' })
  @ApiResponse({ status: 201, type: LocationResponseDto })
  async createLocationUnderWarehouse(
    @Param('warehouseId') warehouseId: string,
    @Body() body: CreateLocationRequestDto,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<CreateLocationOutput> {
    return this.createLocation.execute({
      tenantId: req.user.tenantId,
      warehouseId,
      code: body.code,
      zone: body.zone ?? null,
      isPickable: body.isPickable ?? true,
    });
  }

  @Get(':warehouseId/locations')
  @RequirePermissions('warehouse:read')
  @ApiOperation({ summary: 'List locations for a warehouse' })
  @ApiResponse({ status: 200, type: ListLocationsResponseDto })
  async listLocationsForWarehouse(
    @Param('warehouseId') warehouseId: string,
    @Query() query: ListLocationsQueryDto,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<ListLocationsOutput> {
    return this.listLocations.execute({
      tenantId: req.user.tenantId,
      warehouseId,
      ...(query.page !== undefined ? { page: query.page } : {}),
      ...(query.limit !== undefined ? { limit: query.limit } : {}),
    });
  }

  @Get(':id')
  @RequirePermissions('warehouse:read')
  @ApiOperation({ summary: 'Get a warehouse by id' })
  @ApiResponse({ status: 200, type: WarehouseResponseDto })
  async getById(
    @Param('id') id: string,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<GetWarehouseOutput> {
    return this.getWarehouse.execute({
      tenantId: req.user.tenantId,
      warehouseId: id,
    });
  }
}
