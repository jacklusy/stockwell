import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';

export class AdjustStockRequestDto {
  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000aa' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000bb' })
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
  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000cc' })
  balanceId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000aa' })
  productId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000bb' })
  locationId!: string;

  @ApiProperty({ example: 42.5 })
  onHandQuantity!: number;

  @ApiProperty({ example: 0 })
  reservedQuantity!: number;

  @ApiProperty({ example: 42.5 })
  availableQuantity!: number;

  @ApiProperty({ example: 2 })
  version!: number;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    example: '0190f0e0-0000-7000-8000-0000000000dd',
  })
  movementId!: string | null;

  @ApiProperty({ example: -1.5 })
  quantityDelta!: number;
}

export class TransferStockRequestDto {
  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000aa' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000b1' })
  @IsUUID()
  fromLocationId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000b2' })
  @IsUUID()
  toLocationId!: string;

  @ApiProperty({ example: 5, description: 'Quantity to move from source to destination' })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  quantity!: number;
}

export class TransferStockResponseDto {
  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000aa' })
  productId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000b1' })
  fromLocationId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000b2' })
  toLocationId!: string;

  @ApiProperty({ example: 5 })
  quantity!: number;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000c1' })
  fromBalanceId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000c2' })
  toBalanceId!: string;

  @ApiProperty({ example: 5 })
  fromOnHand!: number;

  @ApiProperty({ example: 10 })
  toOnHand!: number;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000d1' })
  transferOutMovementId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000d2' })
  transferInMovementId!: string;
}

export class ReserveStockRequestDto {
  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000aa' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000bb' })
  @IsUUID()
  locationId!: string;

  @ApiProperty({ example: 3 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  quantity!: number;
}

export class ReserveStockResponseDto {
  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000e1' })
  reservationId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000aa' })
  productId!: string;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000bb' })
  locationId!: string;

  @ApiProperty({ example: 3 })
  quantity!: number;

  @ApiProperty({ example: 3 })
  reservedQuantity!: number;

  @ApiProperty({ example: 7 })
  availableQuantity!: number;
}

export class ReleaseReservationResponseDto {
  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000e1' })
  reservationId!: string;

  @ApiProperty({ example: 'RELEASED' })
  status!: 'RELEASED';

  @ApiProperty({ example: 0 })
  reservedQuantity!: number;
}

export class ConsumeReservationResponseDto {
  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000e1' })
  reservationId!: string;

  @ApiProperty({ example: 'CONSUMED' })
  status!: 'CONSUMED';

  @ApiProperty({ example: 7 })
  onHandQuantity!: number;

  @ApiProperty({ example: 0 })
  reservedQuantity!: number;

  @ApiProperty({ format: 'uuid', example: '0190f0e0-0000-7000-8000-0000000000f1' })
  movementId!: string;
}

