import { Body, Controller, Get, Inject, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import type { CreateProductOutput } from '@/modules/catalogue/application/use-cases/create-product/create-product.output';
import { CreateProductUseCase } from '@/modules/catalogue/application/use-cases/create-product/create-product.usecase';
import type { GetProductOutput } from '@/modules/catalogue/application/use-cases/get-product/get-product.usecase';
import { GetProductUseCase } from '@/modules/catalogue/application/use-cases/get-product/get-product.usecase';
import type { ListProductsOutput } from '@/modules/catalogue/application/use-cases/list-products/list-products.usecase';
import { ListProductsUseCase } from '@/modules/catalogue/application/use-cases/list-products/list-products.usecase';
import {
  JwtAuthGuard,
  type AuthenticatedUser,
} from '@/modules/identity/presentation/guards/jwt-auth.guard';
import {
  PermissionsGuard,
  RequirePermissions,
} from '@/modules/identity/presentation/guards/permissions.guard';

import {
  CreateProductRequestDto,
  ListProductsQueryDto,
  ListProductsResponseDto,
  ProductResponseDto,
} from '../dto/product.dto';

@ApiTags('products')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('products')
export class ProductsController {
  constructor(
    @Inject(CreateProductUseCase)
    private readonly createProduct: CreateProductUseCase,
    @Inject(GetProductUseCase)
    private readonly getProduct: GetProductUseCase,
    @Inject(ListProductsUseCase)
    private readonly listProducts: ListProductsUseCase,
  ) {}

  @Post()
  @RequirePermissions('product:write')
  @ApiOperation({ summary: 'Create a product' })
  @ApiResponse({ status: 201, type: ProductResponseDto })
  async create(
    @Body() body: CreateProductRequestDto,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<CreateProductOutput> {
    return this.createProduct.execute({
      tenantId: req.user.tenantId,
      sku: body.sku,
      name: body.name,
      unitOfMeasure: body.unitOfMeasure,
      reorderPoint: body.reorderPoint ?? null,
    });
  }

  @Get()
  @RequirePermissions('product:read')
  @ApiOperation({ summary: 'List products for the current tenant' })
  @ApiResponse({ status: 200, type: ListProductsResponseDto })
  async list(
    @Query() query: ListProductsQueryDto,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<ListProductsOutput> {
    return this.listProducts.execute({
      tenantId: req.user.tenantId,
      ...(query.page !== undefined ? { page: query.page } : {}),
      ...(query.limit !== undefined ? { limit: query.limit } : {}),
    });
  }

  @Get(':id')
  @RequirePermissions('product:read')
  @ApiOperation({ summary: 'Get a product by id' })
  @ApiResponse({ status: 200, type: ProductResponseDto })
  async getById(
    @Param('id') id: string,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<GetProductOutput> {
    return this.getProduct.execute({
      tenantId: req.user.tenantId,
      productId: id,
    });
  }
}
