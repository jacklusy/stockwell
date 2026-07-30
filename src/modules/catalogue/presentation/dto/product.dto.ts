import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { UNIT_OF_MEASURE_VALUES } from '@/modules/catalogue/domain/entities/product.entity';

export class CreateProductRequestDto {
  @ApiProperty({ example: 'SKU-1001' })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  sku!: string;

  @ApiProperty({ example: 'Widget A' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @ApiProperty({ enum: UNIT_OF_MEASURE_VALUES, example: 'EACH' })
  @IsIn(UNIT_OF_MEASURE_VALUES)
  unitOfMeasure!: (typeof UNIT_OF_MEASURE_VALUES)[number];

  @ApiPropertyOptional({ example: 10, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  reorderPoint?: number | null;
}

export class ProductResponseDto {
  @ApiProperty({ example: '0190f0e0-0000-7000-8000-0000000000aa' })
  id!: string;

  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000001' })
  tenantId!: string;

  @ApiProperty({ example: 'SKU-1001' })
  sku!: string;

  @ApiProperty({ example: 'Widget A' })
  name!: string;

  @ApiProperty({ enum: UNIT_OF_MEASURE_VALUES, example: 'EACH' })
  unitOfMeasure!: string;

  @ApiProperty({ nullable: true, example: 10 })
  reorderPoint!: number | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: '2026-01-15T10:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-01-15T10:00:00.000Z' })
  updatedAt!: string;
}

export class ListProductsQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 42 })
  total!: number;
}

export class ListProductsResponseDto {
  @ApiProperty({ type: [ProductResponseDto] })
  data!: ProductResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
