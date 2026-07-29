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

import { CreateProductUseCase } from './application/use-cases/create-product/create-product.usecase';
import { GetProductUseCase } from './application/use-cases/get-product/get-product.usecase';
import { ListProductsUseCase } from './application/use-cases/list-products/list-products.usecase';
import { PRODUCT_REPOSITORY } from './domain/repositories/product.repository';
import { ProductOrmEntity } from './infrastructure/persistence/entities/product.orm-entity';
import { TypeOrmProductRepository } from './infrastructure/persistence/repositories/typeorm-product.repository';
import { ProductsController } from './presentation/controllers/products.controller';

@Module({
  imports: [
    SharedModule,
    IdentityModule,
    TypeOrmModule.forFeature([ProductOrmEntity]),
  ],
  controllers: [ProductsController],
  providers: [
    { provide: PRODUCT_REPOSITORY, useClass: TypeOrmProductRepository },
    {
      provide: CreateProductUseCase,
      useFactory: (products: TypeOrmProductRepository, clock: Clock, ids: IdGenerator) =>
        new CreateProductUseCase(products, clock, ids),
      inject: [PRODUCT_REPOSITORY, CLOCK, ID_GENERATOR],
    },
    {
      provide: GetProductUseCase,
      useFactory: (products: TypeOrmProductRepository) => new GetProductUseCase(products),
      inject: [PRODUCT_REPOSITORY],
    },
    {
      provide: ListProductsUseCase,
      useFactory: (products: TypeOrmProductRepository) => new ListProductsUseCase(products),
      inject: [PRODUCT_REPOSITORY],
    },
  ],
  exports: [PRODUCT_REPOSITORY],
})
export class CatalogueModule {}
