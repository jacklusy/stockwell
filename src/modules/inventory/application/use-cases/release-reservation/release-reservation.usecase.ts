import {
  CLOCK,
  TRANSACTION_MANAGER,
  type Clock,
  type TransactionManager,
} from '@/shared/application';
import {
  ConflictError,
  NotFoundError,
} from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asTenantId } from '@/shared/domain/branded-ids';

import { asReservationId } from '@/modules/inventory/domain/entities/stock-reservation.entity';
import {
  STOCK_BALANCE_REPOSITORY,
  type StockBalanceRepository,
} from '@/modules/inventory/domain/repositories/stock-balance.repository';
import {
  STOCK_RESERVATION_REPOSITORY,
  type StockReservationRepository,
} from '@/modules/inventory/domain/repositories/stock-reservation.repository';
import { Quantity } from '@/modules/inventory/domain/value-objects/quantity.vo';

export type ReleaseReservationInput = {
  readonly tenantId: string;
  readonly reservationId: string;
};

export type ReleaseReservationOutput = {
  readonly reservationId: string;
  readonly status: 'RELEASED';
  readonly reservedQuantity: number;
};

export class ReleaseReservationUseCase
  implements UseCase<ReleaseReservationInput, ReleaseReservationOutput>
{
  constructor(
    private readonly balances: StockBalanceRepository,
    private readonly reservations: StockReservationRepository,
    private readonly tx: TransactionManager,
    private readonly clock: Clock,
  ) {}

  static inject = [
    STOCK_BALANCE_REPOSITORY,
    STOCK_RESERVATION_REPOSITORY,
    TRANSACTION_MANAGER,
    CLOCK,
  ] as const;

  async execute(input: ReleaseReservationInput): Promise<ReleaseReservationOutput> {
    const tenantId = asTenantId(input.tenantId);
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
      balance.releaseReservation(Quantity.of(reservation.quantity), now);
      reservation.release(now);

      await this.balances.save(tenantId, balance, expectedVersion);
      await this.reservations.save(tenantId, reservation);

      return {
        reservationId: reservation.id,
        status: 'RELEASED' as const,
        reservedQuantity: balance.reserved.value,
      };
    });
  }
}
