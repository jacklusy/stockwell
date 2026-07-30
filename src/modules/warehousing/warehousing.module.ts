import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  CLOCK,
  ID_GENERATOR,
  type Clock,
  type IdGenerator,
} from '@/shared/application';
import { SharedModule } from '@/shared/shared.module';

import { IdentityModule } from '@/modules/identity/identity.module';

import { CreateLocationUseCase } from './application/use-cases/create-location/create-location.usecase';
import { CreateWarehouseUseCase } from './application/use-cases/create-warehouse/create-warehouse.usecase';
import { GetWarehouseUseCase } from './application/use-cases/get-warehouse/get-warehouse.usecase';
import { ListLocationsUseCase } from './application/use-cases/list-locations/list-locations.usecase';
import { ListWarehousesUseCase } from './application/use-cases/list-warehouses/list-warehouses.usecase';
import { LOCATION_REPOSITORY } from './domain/repositories/location.repository';
import { WAREHOUSE_REPOSITORY } from './domain/repositories/warehouse.repository';
import { LocationOrmEntity } from './infrastructure/persistence/entities/location.orm-entity';
import { WarehouseOrmEntity } from './infrastructure/persistence/entities/warehouse.orm-entity';
import { TypeOrmLocationRepository } from './infrastructure/persistence/repositories/typeorm-location.repository';
import { TypeOrmWarehouseRepository } from './infrastructure/persistence/repositories/typeorm-warehouse.repository';
import { WarehousesController } from './presentation/controllers/warehouses.controller';

@Module({
  imports: [
    SharedModule,
    IdentityModule,
    TypeOrmModule.forFeature([WarehouseOrmEntity, LocationOrmEntity]),
  ],
  controllers: [WarehousesController],
  providers: [
    { provide: WAREHOUSE_REPOSITORY, useClass: TypeOrmWarehouseRepository },
    { provide: LOCATION_REPOSITORY, useClass: TypeOrmLocationRepository },
    {
      provide: CreateWarehouseUseCase,
      useFactory: (warehouses: TypeOrmWarehouseRepository, clock: Clock, ids: IdGenerator) =>
        new CreateWarehouseUseCase(warehouses, clock, ids),
      inject: [WAREHOUSE_REPOSITORY, CLOCK, ID_GENERATOR],
    },
    {
      provide: GetWarehouseUseCase,
      useFactory: (warehouses: TypeOrmWarehouseRepository) => new GetWarehouseUseCase(warehouses),
      inject: [WAREHOUSE_REPOSITORY],
    },
    {
      provide: ListWarehousesUseCase,
      useFactory: (warehouses: TypeOrmWarehouseRepository) =>
        new ListWarehousesUseCase(warehouses),
      inject: [WAREHOUSE_REPOSITORY],
    },
    {
      provide: CreateLocationUseCase,
      useFactory: (
        warehouses: TypeOrmWarehouseRepository,
        locations: TypeOrmLocationRepository,
        clock: Clock,
        ids: IdGenerator,
      ) => new CreateLocationUseCase(warehouses, locations, clock, ids),
      inject: [WAREHOUSE_REPOSITORY, LOCATION_REPOSITORY, CLOCK, ID_GENERATOR],
    },
    {
      provide: ListLocationsUseCase,
      useFactory: (
        warehouses: TypeOrmWarehouseRepository,
        locations: TypeOrmLocationRepository,
      ) => new ListLocationsUseCase(warehouses, locations),
      inject: [WAREHOUSE_REPOSITORY, LOCATION_REPOSITORY],
    },
  ],
  exports: [WAREHOUSE_REPOSITORY, LOCATION_REPOSITORY],
})
export class WarehousingModule {}
