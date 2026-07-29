import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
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

import { AdjustStockRequestDto, AdjustStockResponseDto } from '../dto/inventory.dto';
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
    if (!idempotencyKey || idempotencyKey.trim().length === 0) {
      throw new ValidationAppError('Idempotency-Key header is required', [
        { field: 'Idempotency-Key', issue: 'required' },
      ]);
    }

    return this.adjustStock.execute({
      tenantId: req.user.tenantId,
      userId: req.user.userId,
      productId: body.productId,
      locationId: body.locationId,
      targetOnHand: body.targetOnHand,
      reason: body.reason,
      idempotencyKey: idempotencyKey.trim(),
    });
  }
}
