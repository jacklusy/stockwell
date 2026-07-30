import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { ValidationAppError } from '@/shared/application/errors/application-error';

import {
  JwtAuthGuard,
  type AuthenticatedUser,
} from '@/modules/identity/presentation/guards/jwt-auth.guard';
import {
  PermissionsGuard,
  RequirePermissions,
} from '@/modules/identity/presentation/guards/permissions.guard';
import { AdjustStockUseCase } from '@/modules/inventory/application/use-cases/adjust-stock/adjust-stock.usecase';
import { ConsumeReservationUseCase } from '@/modules/inventory/application/use-cases/consume-reservation/consume-reservation.usecase';
import { ReleaseReservationUseCase } from '@/modules/inventory/application/use-cases/release-reservation/release-reservation.usecase';
import { ReserveStockUseCase } from '@/modules/inventory/application/use-cases/reserve-stock/reserve-stock.usecase';
import { TransferStockUseCase } from '@/modules/inventory/application/use-cases/transfer-stock/transfer-stock.usecase';

import {
  AdjustStockRequestDto,
  AdjustStockResponseDto,
  ConsumeReservationResponseDto,
  ReleaseReservationResponseDto,
  ReserveStockRequestDto,
  ReserveStockResponseDto,
  TransferStockRequestDto,
  TransferStockResponseDto,
} from '../dto/inventory.dto';
import {
  IdempotencyKeyInterceptor,
  RequireIdempotencyKey,
} from '../interceptors/idempotency-key.interceptor';

@ApiTags('inventory')
@Controller('inventory')
@UseInterceptors(IdempotencyKeyInterceptor)
export class InventoryController {
  constructor(
    @Inject(AdjustStockUseCase) private readonly adjustStock: AdjustStockUseCase,
    @Inject(TransferStockUseCase) private readonly transferStock: TransferStockUseCase,
    @Inject(ReserveStockUseCase) private readonly reserveStock: ReserveStockUseCase,
    @Inject(ReleaseReservationUseCase)
    private readonly releaseReservation: ReleaseReservationUseCase,
    @Inject(ConsumeReservationUseCase)
    private readonly consumeReservation: ConsumeReservationUseCase,
  ) {}

  @Post('adjust')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('inventory:write')
  @RequireIdempotencyKey()
  @ApiBearerAuth()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Client-generated key; same key + body replays the original response',
  })
  @ApiOperation({ summary: 'Adjust stock on-hand to an absolute quantity' })
  @ApiResponse({ status: 200, type: AdjustStockResponseDto })
  @ApiResponse({ status: 409, description: 'Optimistic lock or concurrent idempotency key' })
  @ApiResponse({ status: 422, description: 'Idempotency key reused with a different body' })
  async adjust(
    @Body() body: AdjustStockRequestDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<AdjustStockResponseDto> {
    const key = requireIdempotencyKey(idempotencyKey);
    return this.adjustStock.execute({
      tenantId: req.user.tenantId,
      userId: req.user.userId,
      productId: body.productId,
      locationId: body.locationId,
      targetOnHand: body.targetOnHand,
      reason: body.reason,
      idempotencyKey: key,
    });
  }

  @Post('transfer')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('inventory:write')
  @RequireIdempotencyKey()
  @ApiBearerAuth()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Client-generated key; same key + body replays the original response',
  })
  @ApiOperation({
    summary: 'Transfer stock between locations',
    description:
      'Locks both balances with SELECT FOR UPDATE ordered by id to avoid deadlocks.',
  })
  @ApiResponse({ status: 200, type: TransferStockResponseDto })
  @ApiResponse({ status: 409, description: 'Lock conflict or concurrent idempotency key' })
  @ApiResponse({ status: 422, description: 'Idempotency key reused with a different body' })
  async transfer(
    @Body() body: TransferStockRequestDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<TransferStockResponseDto> {
    const key = requireIdempotencyKey(idempotencyKey);
    return this.transferStock.execute({
      tenantId: req.user.tenantId,
      userId: req.user.userId,
      productId: body.productId,
      fromLocationId: body.fromLocationId,
      toLocationId: body.toLocationId,
      quantity: body.quantity,
      idempotencyKey: key,
    });
  }

  @Post('reservations')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('inventory:write')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reserve available stock at a location' })
  @ApiResponse({ status: 201, type: ReserveStockResponseDto })
  async reserve(
    @Body() body: ReserveStockRequestDto,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<ReserveStockResponseDto> {
    return this.reserveStock.execute({
      tenantId: req.user.tenantId,
      productId: body.productId,
      locationId: body.locationId,
      quantity: body.quantity,
    });
  }

  @Post('reservations/:reservationId/release')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('inventory:write')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Release an active reservation' })
  @ApiResponse({ status: 200, type: ReleaseReservationResponseDto })
  async release(
    @Param('reservationId') reservationId: string,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<ReleaseReservationResponseDto> {
    return this.releaseReservation.execute({
      tenantId: req.user.tenantId,
      reservationId,
    });
  }

  @Post('reservations/:reservationId/consume')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('inventory:write')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Consume an active reservation (issues stock)' })
  @ApiResponse({ status: 200, type: ConsumeReservationResponseDto })
  async consume(
    @Param('reservationId') reservationId: string,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<ConsumeReservationResponseDto> {
    return this.consumeReservation.execute({
      tenantId: req.user.tenantId,
      userId: req.user.userId,
      reservationId,
    });
  }
}

function requireIdempotencyKey(idempotencyKey: string | undefined): string {
  if (!idempotencyKey || idempotencyKey.trim().length === 0) {
    throw new ValidationAppError('Idempotency-Key header is required', [
      { field: 'Idempotency-Key', issue: 'required' },
    ]);
  }
  return idempotencyKey.trim();
}
