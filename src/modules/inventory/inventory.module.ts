import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  CLOCK,
  ID_GENERATOR,
  TRANSACTION_MANAGER,
  type Clock,
  type IdGenerator,
  type TransactionManager,
} from '@/shared/application';
import { SharedModule } from '@/shared/shared.module';

import { CatalogueModule } from '@/modules/catalogue/catalogue.module';
import { PRODUCT_REPOSITORY } from '@/modules/catalogue/domain/repositories/product.repository';
import { TypeOrmProductRepository } from '@/modules/catalogue/infrastructure/persistence/repositories/typeorm-product.repository';
import { IdentityModule } from '@/modules/identity/identity.module';
import { LOCATION_REPOSITORY } from '@/modules/warehousing/domain/repositories/location.repository';
import { TypeOrmLocationRepository } from '@/modules/warehousing/infrastructure/persistence/repositories/typeorm-location.repository';
import { WarehousingModule } from '@/modules/warehousing/warehousing.module';

import { AdjustStockUseCase } from './application/use-cases/adjust-stock/adjust-stock.usecase';
import { IDEMPOTENCY_KEY_REPOSITORY } from './domain/repositories/idempotency-key.repository';
import { STOCK_BALANCE_REPOSITORY } from './domain/repositories/stock-balance.repository';
import { STOCK_MOVEMENT_REPOSITORY } from './domain/repositories/stock-movement.repository';
import { IdempotencyKeyOrmEntity } from './infrastructure/persistence/entities/idempotency-key.orm-entity';
import { StockBalanceOrmEntity } from './infrastructure/persistence/entities/stock-balance.orm-entity';
import { StockMovementOrmEntity } from './infrastructure/persistence/entities/stock-movement.orm-entity';
import { TypeOrmIdempotencyKeyRepository } from './infrastructure/persistence/repositories/typeorm-idempotency-key.repository';
import { TypeOrmStockBalanceRepository } from './infrastructure/persistence/repositories/typeorm-stock-balance.repository';
import { TypeOrmStockMovementRepository } from './infrastructure/persistence/repositories/typeorm-stock-movement.repository';
import { InventoryController } from './presentation/controllers/inventory.controller';
import { IdempotencyKeyInterceptor } from './presentation/interceptors/idempotency-key.interceptor';

@Module({
  imports: [
    SharedModule,
    IdentityModule,
    CatalogueModule,
    WarehousingModule,
    TypeOrmModule.forFeature([
      StockBalanceOrmEntity,
      StockMovementOrmEntity,
      IdempotencyKeyOrmEntity,
    ]),
  ],
  controllers: [InventoryController],
  providers: [
    IdempotencyKeyInterceptor,
    { provide: STOCK_BALANCE_REPOSITORY, useClass: TypeOrmStockBalanceRepository },
    { provide: STOCK_MOVEMENT_REPOSITORY, useClass: TypeOrmStockMovementRepository },
    { provide: IDEMPOTENCY_KEY_REPOSITORY, useClass: TypeOrmIdempotencyKeyRepository },
    {
      provide: AdjustStockUseCase,
      useFactory: (
        products: TypeOrmProductRepository,
        locations: TypeOrmLocationRepository,
        balances: TypeOrmStockBalanceRepository,
        movements: TypeOrmStockMovementRepository,
        idempotencyKeys: TypeOrmIdempotencyKeyRepository,
        tx: TransactionManager,
        clock: Clock,
        ids: IdGenerator,
      ) =>
        new AdjustStockUseCase(
          products,
          locations,
          balances,
          movements,
          idempotencyKeys,
          tx,
          clock,
          ids,
        ),
      inject: [
        PRODUCT_REPOSITORY,
        LOCATION_REPOSITORY,
        STOCK_BALANCE_REPOSITORY,
        STOCK_MOVEMENT_REPOSITORY,
        IDEMPOTENCY_KEY_REPOSITORY,
        TRANSACTION_MANAGER,
        CLOCK,
        ID_GENERATOR,
      ],
    },
  ],
})
export class InventoryModule {}
