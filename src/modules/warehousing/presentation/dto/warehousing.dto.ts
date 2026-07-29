import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateWarehouseRequestDto {
  @ApiProperty({ example: 'MAIN' })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  code!: string;

  @ApiProperty({ example: 'Main Warehouse' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({
    example: { line1: '12 Dock Rd', city: 'Leeds', country: 'GB' },
    nullable: true,
  })
  @IsOptional()
  @IsObject()
  address?: Record<string, string> | null;
}

export class WarehouseResponseDto {
  @ApiProperty({ example: '0190f0e0-0000-7000-8000-0000000000d1' })
  id!: string;

  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000001' })
  tenantId!: string;

  @ApiProperty({ example: 'MAIN' })
  code!: string;

  @ApiProperty({ example: 'Main Warehouse' })
  name!: string;

  @ApiProperty({
    nullable: true,
    example: { line1: '12 Dock Rd', city: 'Leeds', country: 'GB' },
  })
  address!: Record<string, string> | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: '2026-01-15T10:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-01-15T10:00:00.000Z' })
  updatedAt!: string;
}

export class ListWarehousesQueryDto {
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

export class ListWarehousesResponseDto {
  @ApiProperty({ type: [WarehouseResponseDto] })
  data!: WarehouseResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}

export class CreateLocationRequestDto {
  @ApiProperty({ example: 'A-01' })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  code!: string;

  @ApiPropertyOptional({ example: 'ZONE-A', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  zone?: string | null;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isPickable?: boolean;
}

export class LocationResponseDto {
  @ApiProperty({ example: '0190f0e0-0000-7000-8000-0000000000e1' })
  id!: string;

  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000001' })
  tenantId!: string;

  @ApiProperty({ example: '0190f0e0-0000-7000-8000-0000000000d1' })
  warehouseId!: string;

  @ApiProperty({ example: 'A-01' })
  code!: string;

  @ApiProperty({ nullable: true, example: 'ZONE-A' })
  zone!: string | null;

  @ApiProperty({ example: true })
  isPickable!: boolean;

  @ApiProperty({ example: '2026-01-15T10:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-01-15T10:00:00.000Z' })
  updatedAt!: string;
}

export class ListLocationsQueryDto {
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

export class ListLocationsResponseDto {
  @ApiProperty({ type: [LocationResponseDto] })
  data!: LocationResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
