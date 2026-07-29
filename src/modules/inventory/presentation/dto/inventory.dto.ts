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

export class TransferStockRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  fromLocationId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  toLocationId!: string;

  @ApiProperty({ example: 5, description: 'Quantity to move from source to destination' })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  quantity!: number;
}

export class TransferStockResponseDto {
  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ format: 'uuid' })
  fromLocationId!: string;

  @ApiProperty({ format: 'uuid' })
  toLocationId!: string;

  @ApiProperty({ example: 5 })
  quantity!: number;

  @ApiProperty({ format: 'uuid' })
  fromBalanceId!: string;

  @ApiProperty({ format: 'uuid' })
  toBalanceId!: string;

  @ApiProperty({ example: 5 })
  fromOnHand!: number;

  @ApiProperty({ example: 10 })
  toOnHand!: number;

  @ApiProperty({ format: 'uuid' })
  transferOutMovementId!: string;

  @ApiProperty({ format: 'uuid' })
  transferInMovementId!: string;
}

export class ReserveStockRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  locationId!: string;

  @ApiProperty({ example: 3 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  quantity!: number;
}

export class ReserveStockResponseDto {
  @ApiProperty({ format: 'uuid' })
  reservationId!: string;

  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ format: 'uuid' })
  locationId!: string;

  @ApiProperty({ example: 3 })
  quantity!: number;

  @ApiProperty({ example: 3 })
  reservedQuantity!: number;

  @ApiProperty({ example: 7 })
  availableQuantity!: number;
}

export class ReleaseReservationResponseDto {
  @ApiProperty({ format: 'uuid' })
  reservationId!: string;

  @ApiProperty({ example: 'RELEASED' })
  status!: 'RELEASED';

  @ApiProperty({ example: 0 })
  reservedQuantity!: number;
}

export class ConsumeReservationResponseDto {
  @ApiProperty({ format: 'uuid' })
  reservationId!: string;

  @ApiProperty({ example: 'CONSUMED' })
  status!: 'CONSUMED';

  @ApiProperty({ example: 7 })
  onHandQuantity!: number;

  @ApiProperty({ example: 0 })
  reservedQuantity!: number;

  @ApiProperty({ format: 'uuid' })
  movementId!: string;
}

