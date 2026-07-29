import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';

export class AdjustStockRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  locationId!: string;

  @ApiProperty({ example: 42.5, description: 'Absolute on-hand quantity after adjustment' })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  targetOnHand!: number;

  @ApiProperty({ example: 'Cycle count variance' })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}

export class AdjustStockResponseDto {
  @ApiProperty({ format: 'uuid' })
  balanceId!: string;

  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ format: 'uuid' })
  locationId!: string;

  @ApiProperty({ example: 42.5 })
  onHandQuantity!: number;

  @ApiProperty({ example: 0 })
  reservedQuantity!: number;

  @ApiProperty({ example: 42.5 })
  availableQuantity!: number;

  @ApiProperty({ example: 2 })
  version!: number;

  @ApiProperty({ format: 'uuid', nullable: true })
  movementId!: string | null;

  @ApiProperty({ example: -1.5 })
  quantityDelta!: number;
}
