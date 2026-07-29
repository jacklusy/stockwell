import {
  CLOCK,
  ID_GENERATOR,
  TRANSACTION_MANAGER,
  type Clock,
  type IdGenerator,
  type TransactionManager,
} from '@/shared/application';
import {
  ConflictError,
  NotFoundError,
} from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId, asUserId } from '@/shared/domain/branded-ids';

import { asReservationId } from '@/modules/inventory/domain/entities/stock-reservation.entity';
import {
  STOCK_BALANCE_REPOSITORY,
  type StockBalanceRepository,
} from '@/modules/inventory/domain/repositories/stock-balance.repository';
import {
  STOCK_MOVEMENT_REPOSITORY,
  type StockMovementRepository,
} from '@/modules/inventory/domain/repositories/stock-movement.repository';
import {
  STOCK_RESERVATION_REPOSITORY,
  type StockReservationRepository,
} from '@/modules/inventory/domain/repositories/stock-reservation.repository';
import { Quantity } from '@/modules/inventory/domain/value-objects/quantity.vo';

export type ConsumeReservationInput = {
  readonly tenantId: string;
  readonly userId: string;
  readonly reservationId: string;
};

export type ConsumeReservationOutput = {
  readonly reservationId: string;
  readonly status: 'CONSUMED';
  readonly onHandQuantity: number;
  readonly reservedQuantity: number;
  readonly movementId: string;
};

export class ConsumeReservationUseCase
  implements UseCase<ConsumeReservationInput, ConsumeReservationOutput>
{
  constructor(
    private readonly balances: StockBalanceRepository,
    private readonly reservations: StockReservationRepository,
    private readonly movements: StockMovementRepository,
    private readonly tx: TransactionManager,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  static inject = [
    STOCK_BALANCE_REPOSITORY,
    STOCK_RESERVATION_REPOSITORY,
    STOCK_MOVEMENT_REPOSITORY,
    TRANSACTION_MANAGER,
    CLOCK,
    ID_GENERATOR,
  ] as const;

  async execute(input: ConsumeReservationInput): Promise<ConsumeReservationOutput> {
    const tenantId = asTenantId(input.tenantId);
    const userId = asUserId(input.userId);
    const reservationId = asReservationId(input.reservationId);
    const now = this.clock.now();

    return this.tx.runInTransaction(async () => {
      const reservation = await this.reservations.findById(tenantId, reservationId);
      if (!reservation) {
        throw new NotFoundError('Reservation not found');
      }
      if (reservation.status !== 'ACTIVE') {
        throw new ConflictError('Reservation is not active', [
          { field: 'status', issue: 'not_active' },
        ]);
      }

      const balance = await this.balances.findByProductAndLocation(
        tenantId,
        reservation.productId,
        reservation.locationId,
      );
      if (!balance) {
        throw new NotFoundError('Stock balance not found');
      }

      const expectedVersion = balance.version;
      balance.consumeReservation(Quantity.of(reservation.quantity), now);
      reservation.consume(now);
      const draft = balance.pullPendingMovements()[0];
      balance.pullDomainEvents();
      if (!draft) {
        throw new Error('Expected consume movement draft');
      }

      await this.balances.save(tenantId, balance, expectedVersion);
      await this.reservations.save(tenantId, reservation);

      const movementId = this.ids.generate();
      await this.movements.insert(tenantId, {
        id: movementId,
        tenantId,
        productId: reservation.productId,
        locationId: reservation.locationId,
        type: draft.type,
        quantityDelta: draft.quantityDelta,
        resultingQuantity: draft.resultingQuantity,
        reason: draft.reason,
        idempotencyKeyId: null,
        linkedMovementId: null,
        occurredAt: now,
        createdBy: userId,
      });

      return {
        reservationId: reservation.id,
        status: 'CONSUMED' as const,
        onHandQuantity: balance.onHand.value,
        reservedQuantity: balance.reserved.value,
        movementId,
      };
    });
  }
}
