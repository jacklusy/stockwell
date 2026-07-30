import {
  CLOCK,
  ID_GENERATOR,
  TRANSACTION_MANAGER,
  type Clock,
  type IdGenerator,
  type TransactionManager,
} from '@/shared/application';
import { NotFoundError, ValidationAppError } from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import { asLocationId, asProductId, asTenantId } from '@/shared/domain/branded-ids';

import { StockReservation } from '@/modules/inventory/domain/entities/stock-reservation.entity';
import {
  STOCK_BALANCE_REPOSITORY,
  type StockBalanceRepository,
} from '@/modules/inventory/domain/repositories/stock-balance.repository';
import {
  STOCK_RESERVATION_REPOSITORY,
  type StockReservationRepository,
} from '@/modules/inventory/domain/repositories/stock-reservation.repository';
import { Quantity } from '@/modules/inventory/domain/value-objects/quantity.vo';

export type ReserveStockInput = {
  readonly tenantId: string;
  readonly productId: string;
  readonly locationId: string;
  readonly quantity: number;
};

export type ReserveStockOutput = {
  readonly reservationId: string;
  readonly productId: string;
  readonly locationId: string;
  readonly quantity: number;
  readonly reservedQuantity: number;
  readonly availableQuantity: number;
};

export class ReserveStockUseCase implements UseCase<ReserveStockInput, ReserveStockOutput> {
  constructor(
    private readonly balances: StockBalanceRepository,
    private readonly reservations: StockReservationRepository,
    private readonly tx: TransactionManager,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  static inject = [
    STOCK_BALANCE_REPOSITORY,
    STOCK_RESERVATION_REPOSITORY,
    TRANSACTION_MANAGER,
    CLOCK,
    ID_GENERATOR,
  ] as const;

  async execute(input: ReserveStockInput): Promise<ReserveStockOutput> {
    if (input.quantity <= 0) {
      throw new ValidationAppError('Reservation quantity must be positive', [
        { field: 'quantity', issue: 'must_be_positive' },
      ]);
    }

    const tenantId = asTenantId(input.tenantId);
    const productId = asProductId(input.productId);
    const locationId = asLocationId(input.locationId);
    const now = this.clock.now();

    return this.tx.runInTransaction(async () => {
      const balance = await this.balances.findByProductAndLocation(
        tenantId,
        productId,
        locationId,
      );
      if (!balance) {
        throw new NotFoundError('Stock balance not found');
      }

      const expectedVersion = balance.version;
      balance.reserve(Quantity.of(input.quantity), now);
      await this.balances.save(tenantId, balance, expectedVersion);

      const reservation = StockReservation.create({
        id: this.ids.generate(),
        tenantId,
        productId,
        locationId,
        quantity: input.quantity,
        now,
      });
      await this.reservations.save(tenantId, reservation);

      return {
        reservationId: reservation.id,
        productId,
        locationId,
        quantity: input.quantity,
        reservedQuantity: balance.reserved.value,
        availableQuantity: balance.available.value,
      };
    });
  }
}
