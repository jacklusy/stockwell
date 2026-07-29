import { createHash } from 'node:crypto';

import { z } from 'zod';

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
  IdempotencyKeyReuseError,
  NotFoundError,
  ValidationAppError,
} from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import {
  asLocationId,
  asProductId,
  asTenantId,
  asUserId,
  type StockBalanceId,
} from '@/shared/domain/branded-ids';

import {
  PRODUCT_REPOSITORY,
  type ProductRepository,
} from '@/modules/catalogue/domain/repositories/product.repository';
import { StockBalance } from '@/modules/inventory/domain/entities/stock-balance.entity';
import {
  IDEMPOTENCY_KEY_REPOSITORY,
  type IdempotencyKeyRepository,
} from '@/modules/inventory/domain/repositories/idempotency-key.repository';
import {
  STOCK_BALANCE_REPOSITORY,
  type StockBalanceRepository,
} from '@/modules/inventory/domain/repositories/stock-balance.repository';
import {
  STOCK_MOVEMENT_REPOSITORY,
  type StockMovementRepository,
} from '@/modules/inventory/domain/repositories/stock-movement.repository';
import { Quantity } from '@/modules/inventory/domain/value-objects/quantity.vo';
import {
  LOCATION_REPOSITORY,
  type LocationRepository,
} from '@/modules/warehousing/domain/repositories/location.repository';

import type { TransferStockInput } from './transfer-stock.input';
import type { TransferStockOutput } from './transfer-stock.output';

const TRANSFER_ENDPOINT = 'POST /inventory/transfer';
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

const transferStockOutputSchema = z.object({
  productId: z.string(),
  fromLocationId: z.string(),
  toLocationId: z.string(),
  quantity: z.number(),
  fromBalanceId: z.string(),
  toBalanceId: z.string(),
  fromOnHand: z.number(),
  toOnHand: z.number(),
  transferOutMovementId: z.string(),
  transferInMovementId: z.string(),
});

export class TransferStockUseCase implements UseCase<TransferStockInput, TransferStockOutput> {
  constructor(
    private readonly products: ProductRepository,
    private readonly locations: LocationRepository,
    private readonly balances: StockBalanceRepository,
    private readonly movements: StockMovementRepository,
    private readonly idempotencyKeys: IdempotencyKeyRepository,
    private readonly tx: TransactionManager,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  static inject = [
    PRODUCT_REPOSITORY,
    LOCATION_REPOSITORY,
    STOCK_BALANCE_REPOSITORY,
    STOCK_MOVEMENT_REPOSITORY,
    IDEMPOTENCY_KEY_REPOSITORY,
    TRANSACTION_MANAGER,
    CLOCK,
    ID_GENERATOR,
  ] as const;

  async execute(input: TransferStockInput): Promise<TransferStockOutput> {
    if (input.fromLocationId === input.toLocationId) {
      throw new ValidationAppError('Source and destination locations must differ', [
        { field: 'toLocationId', issue: 'same_as_source' },
      ]);
    }

    const tenantId = asTenantId(input.tenantId);
    const userId = asUserId(input.userId);
    const productId = asProductId(input.productId);
    const fromLocationId = asLocationId(input.fromLocationId);
    const toLocationId = asLocationId(input.toLocationId);
    const requestHash = hashTransferRequest(input);
    const now = this.clock.now();
    const quantity = Quantity.of(input.quantity);
    if (quantity.value <= 0) {
      throw new ValidationAppError('Transfer quantity must be positive', [
        { field: 'quantity', issue: 'must_be_positive' },
      ]);
    }

    return this.tx.runInTransaction(async () => {
      const claim = await this.idempotencyKeys.claim(tenantId, {
        id: this.ids.generate(),
        key: input.idempotencyKey,
        endpoint: TRANSFER_ENDPOINT,
        requestHash,
        expiresAt: new Date(now.getTime() + IDEMPOTENCY_TTL_MS),
        createdAt: now,
      });

      if (claim.kind === 'replay') {
        return parseTransferOutput(claim.record.responseBody);
      }
      if (claim.kind === 'conflict') {
        throw new IdempotencyKeyReuseError(
          'Idempotency key was already used with a different request body',
          [{ field: 'Idempotency-Key', issue: 'body_mismatch' }],
        );
      }
      if (claim.kind === 'in_progress') {
        throw new ConflictError('A request with this idempotency key is already in progress', [
          { field: 'Idempotency-Key', issue: 'in_progress' },
        ]);
      }

      if (!(await this.products.findById(tenantId, productId))) {
        throw new NotFoundError('Product not found');
      }
      if (!(await this.locations.findById(tenantId, fromLocationId))) {
        throw new NotFoundError('Source location not found');
      }
      if (!(await this.locations.findById(tenantId, toLocationId))) {
        throw new NotFoundError('Destination location not found');
      }

      let fromBalance = await this.balances.findByProductAndLocation(
        tenantId,
        productId,
        fromLocationId,
      );
      if (!fromBalance) {
        throw new NotFoundError('Source stock balance not found');
      }

      let toBalance = await this.balances.findByProductAndLocation(
        tenantId,
        productId,
        toLocationId,
      );
      if (!toBalance) {
        toBalance = StockBalance.create({
          id: this.ids.generate(),
          tenantId,
          productId,
          locationId: toLocationId,
          now,
        });
        await this.balances.save(tenantId, toBalance, 0);
      }

      // Deadlock avoidance: always lock lower id first (ADR-0005).
      const fromBalanceId = fromBalance.id;
      const toBalanceId = toBalance.id;
      const orderedIds = orderBalanceIds(fromBalanceId, toBalanceId);
      const locked = await this.balances.lockByIdsOrdered(tenantId, orderedIds);
      const lockedFrom = locked.find((item) => item.id === fromBalanceId);
      const lockedTo = locked.find((item) => item.id === toBalanceId);
      if (!lockedFrom || !lockedTo) {
        throw new ConflictError('Failed to lock stock balances for transfer');
      }
      fromBalance = lockedFrom;
      toBalance = lockedTo;

      const fromExpectedVersion = fromBalance.version;
      const toExpectedVersion = toBalance.version;

      fromBalance.transferOut(quantity, now);
      toBalance.transferIn(quantity, now);
      fromBalance.pullDomainEvents();
      toBalance.pullDomainEvents();
      const outDraft = fromBalance.pullPendingMovements()[0];
      const inDraft = toBalance.pullPendingMovements()[0];
      if (!outDraft || !inDraft) {
        throw new Error('Expected transfer movement drafts');
      }

      await this.balances.save(tenantId, fromBalance, fromExpectedVersion);
      await this.balances.save(tenantId, toBalance, toExpectedVersion);

      const outMovementId = this.ids.generate();
      const inMovementId = this.ids.generate();

      await this.movements.insert(tenantId, {
        id: outMovementId,
        tenantId,
        productId,
        locationId: fromLocationId,
        type: 'TRANSFER_OUT',
        quantityDelta: outDraft.quantityDelta,
        resultingQuantity: outDraft.resultingQuantity,
        reason: null,
        idempotencyKeyId: claim.record.id,
        linkedMovementId: inMovementId,
        occurredAt: now,
        createdBy: userId,
      });
      await this.movements.insert(tenantId, {
        id: inMovementId,
        tenantId,
        productId,
        locationId: toLocationId,
        type: 'TRANSFER_IN',
        quantityDelta: inDraft.quantityDelta,
        resultingQuantity: inDraft.resultingQuantity,
        reason: null,
        idempotencyKeyId: claim.record.id,
        linkedMovementId: outMovementId,
        occurredAt: now,
        createdBy: userId,
      });

      const output: TransferStockOutput = {
        productId,
        fromLocationId,
        toLocationId,
        quantity: quantity.value,
        fromBalanceId: fromBalance.id,
        toBalanceId: toBalance.id,
        fromOnHand: fromBalance.onHand.value,
        toOnHand: toBalance.onHand.value,
        transferOutMovementId: outMovementId,
        transferInMovementId: inMovementId,
      };

      await this.idempotencyKeys.complete(tenantId, claim.record.id, 200, output);
      return output;
    });
  }
}

function orderBalanceIds(a: StockBalanceId, b: StockBalanceId): StockBalanceId[] {
  return a < b ? [a, b] : [b, a];
}

function hashTransferRequest(input: TransferStockInput): string {
  const canonical = JSON.stringify({
    productId: input.productId,
    fromLocationId: input.fromLocationId,
    toLocationId: input.toLocationId,
    quantity: input.quantity,
  });
  return createHash('sha256').update(canonical).digest('hex');
}

function parseTransferOutput(body: unknown): TransferStockOutput {
  const parsed = transferStockOutputSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error('Stored idempotent response is corrupt');
  }
  return parsed.data;
}
