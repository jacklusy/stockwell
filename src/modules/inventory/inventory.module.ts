import { BullModule } from '@nestjs/bullmq';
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

import { APP_CONFIG, AppConfigModule, type AppConfig } from '@/config/env';

import { CatalogueModule } from '@/modules/catalogue/catalogue.module';
import { PRODUCT_REPOSITORY } from '@/modules/catalogue/domain/repositories/product.repository';
import { ProductOrmEntity } from '@/modules/catalogue/infrastructure/persistence/entities/product.orm-entity';
import { TypeOrmProductRepository } from '@/modules/catalogue/infrastructure/persistence/repositories/typeorm-product.repository';
import { IdentityModule } from '@/modules/identity/identity.module';
import { TenantOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { LOCATION_REPOSITORY } from '@/modules/warehousing/domain/repositories/location.repository';
import { TypeOrmLocationRepository } from '@/modules/warehousing/infrastructure/persistence/repositories/typeorm-location.repository';
import { WarehousingModule } from '@/modules/warehousing/warehousing.module';

import { AdjustStockUseCase } from './application/use-cases/adjust-stock/adjust-stock.usecase';
import { ConsumeReservationUseCase } from './application/use-cases/consume-reservation/consume-reservation.usecase';
import { ReleaseReservationUseCase } from './application/use-cases/release-reservation/release-reservation.usecase';
import { ReserveStockUseCase } from './application/use-cases/reserve-stock/reserve-stock.usecase';
import { TransferStockUseCase } from './application/use-cases/transfer-stock/transfer-stock.usecase';
import { IDEMPOTENCY_KEY_REPOSITORY } from './domain/repositories/idempotency-key.repository';
import { STOCK_BALANCE_REPOSITORY } from './domain/repositories/stock-balance.repository';
import { STOCK_MOVEMENT_REPOSITORY } from './domain/repositories/stock-movement.repository';
import { STOCK_RESERVATION_REPOSITORY } from './domain/repositories/stock-reservation.repository';
import { LowStockProcessor } from './infrastructure/jobs/low-stock.processor';
import {
  LOW_STOCK_JOB_OPTIONS,
  LOW_STOCK_QUEUE,
} from './infrastructure/jobs/low-stock.types';
import { IdempotencyKeyOrmEntity } from './infrastructure/persistence/entities/idempotency-key.orm-entity';
import { LowStockAlertOrmEntity } from './infrastructure/persistence/entities/low-stock-alert.orm-entity';
import { StockBalanceOrmEntity } from './infrastructure/persistence/entities/stock-balance.orm-entity';
import { StockMovementOrmEntity } from './infrastructure/persistence/entities/stock-movement.orm-entity';
import { StockReservationOrmEntity } from './infrastructure/persistence/entities/stock-reservation.orm-entity';
import { TypeOrmIdempotencyKeyRepository } from './infrastructure/persistence/repositories/typeorm-idempotency-key.repository';
import { TypeOrmStockBalanceRepository } from './infrastructure/persistence/repositories/typeorm-stock-balance.repository';
import { TypeOrmStockMovementRepository } from './infrastructure/persistence/repositories/typeorm-stock-movement.repository';
import { TypeOrmStockReservationRepository } from './infrastructure/persistence/repositories/typeorm-stock-reservation.repository';
import { InventoryController } from './presentation/controllers/inventory.controller';
import { IdempotencyKeyInterceptor } from './presentation/interceptors/idempotency-key.interceptor';

@Module({
  imports: [
    SharedModule,
    AppConfigModule,
    IdentityModule,
    CatalogueModule,
    WarehousingModule,
    BullModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        connection: {
          url: config.redis.url,
          maxRetriesPerRequest: null,
        },
      }),
    }),
    BullModule.registerQueue({
      name: LOW_STOCK_QUEUE,
      defaultJobOptions: {
        attempts: LOW_STOCK_JOB_OPTIONS.attempts,
        backoff: LOW_STOCK_JOB_OPTIONS.backoff,
        removeOnComplete: LOW_STOCK_JOB_OPTIONS.removeOnComplete,
        removeOnFail: LOW_STOCK_JOB_OPTIONS.removeOnFail,
      },
    }),
    TypeOrmModule.forFeature([
      StockBalanceOrmEntity,
      StockMovementOrmEntity,
      IdempotencyKeyOrmEntity,
      StockReservationOrmEntity,
      ProductOrmEntity,
      LowStockAlertOrmEntity,
      TenantOrmEntity,
    ]),
  ],
  controllers: [InventoryController],
  providers: [
    IdempotencyKeyInterceptor,
    LowStockProcessor,
    { provide: STOCK_BALANCE_REPOSITORY, useClass: TypeOrmStockBalanceRepository },
    { provide: STOCK_MOVEMENT_REPOSITORY, useClass: TypeOrmStockMovementRepository },
    { provide: IDEMPOTENCY_KEY_REPOSITORY, useClass: TypeOrmIdempotencyKeyRepository },
    { provide: STOCK_RESERVATION_REPOSITORY, useClass: TypeOrmStockReservationRepository },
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
    {
      provide: TransferStockUseCase,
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
        new TransferStockUseCase(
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
    {
      provide: ReserveStockUseCase,
      useFactory: (
        balances: TypeOrmStockBalanceRepository,
        reservations: TypeOrmStockReservationRepository,
        tx: TransactionManager,
        clock: Clock,
        ids: IdGenerator,
      ) => new ReserveStockUseCase(balances, reservations, tx, clock, ids),
      inject: [
        STOCK_BALANCE_REPOSITORY,
        STOCK_RESERVATION_REPOSITORY,
        TRANSACTION_MANAGER,
        CLOCK,
        ID_GENERATOR,
      ],
    },
    {
      provide: ReleaseReservationUseCase,
      useFactory: (
        balances: TypeOrmStockBalanceRepository,
        reservations: TypeOrmStockReservationRepository,
        tx: TransactionManager,
        clock: Clock,
      ) => new ReleaseReservationUseCase(balances, reservations, tx, clock),
      inject: [STOCK_BALANCE_REPOSITORY, STOCK_RESERVATION_REPOSITORY, TRANSACTION_MANAGER, CLOCK],
    },
    {
      provide: ConsumeReservationUseCase,
      useFactory: (
        balances: TypeOrmStockBalanceRepository,
        reservations: TypeOrmStockReservationRepository,
        movements: TypeOrmStockMovementRepository,
        tx: TransactionManager,
        clock: Clock,
        ids: IdGenerator,
      ) => new ConsumeReservationUseCase(balances, reservations, movements, tx, clock, ids),
      inject: [
        STOCK_BALANCE_REPOSITORY,
        STOCK_RESERVATION_REPOSITORY,
        STOCK_MOVEMENT_REPOSITORY,
        TRANSACTION_MANAGER,
        CLOCK,
        ID_GENERATOR,
      ],
    },
  ],
})
export class InventoryModule {}
