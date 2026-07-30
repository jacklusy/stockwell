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
} from '@/shared/application/errors/application-error';
import type { UseCase } from '@/shared/application/use-case';
import {
  asLocationId,
  asProductId,
  asTenantId,
  asUserId,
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

import type { AdjustStockInput } from './adjust-stock.input';
import type { AdjustStockOutput } from './adjust-stock.output';

const ADJUST_ENDPOINT = 'POST /inventory/adjust';
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

const adjustStockOutputSchema = z.object({
  balanceId: z.string(),
  productId: z.string(),
  locationId: z.string(),
  onHandQuantity: z.number(),
  reservedQuantity: z.number(),
  availableQuantity: z.number(),
  version: z.number(),
  movementId: z.string().nullable(),
  quantityDelta: z.number(),
});


export class AdjustStockUseCase implements UseCase<AdjustStockInput, AdjustStockOutput> {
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

  async execute(input: AdjustStockInput): Promise<AdjustStockOutput> {
    const tenantId = asTenantId(input.tenantId);
    const userId = asUserId(input.userId);
    const productId = asProductId(input.productId);
    const locationId = asLocationId(input.locationId);
    const requestHash = hashAdjustRequest(input);
    const now = this.clock.now();

    return this.tx.runInTransaction(async () => {
      const claim = await this.idempotencyKeys.claim(tenantId, {
        id: this.ids.generate(),
        key: input.idempotencyKey,
        endpoint: ADJUST_ENDPOINT,
        requestHash,
        expiresAt: new Date(now.getTime() + IDEMPOTENCY_TTL_MS),
        createdAt: now,
      });

      if (claim.kind === 'replay') {
        return parseAdjustStockOutput(claim.record.responseBody);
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

      const product = await this.products.findById(tenantId, productId);
      if (!product) {
        throw new NotFoundError('Product not found');
      }
      const location = await this.locations.findById(tenantId, locationId);
      if (!location) {
        throw new NotFoundError('Location not found');
      }

      let balance = await this.balances.findByProductAndLocation(
        tenantId,
        productId,
        locationId,
      );
      let expectedVersion = 0;
      if (!balance) {
        balance = StockBalance.create({
          id: this.ids.generate(),
          tenantId,
          productId,
          locationId,
          now,
        });
      } else {
        expectedVersion = balance.version;
      }

      balance.adjust(Quantity.of(input.targetOnHand), input.reason, now);
      const drafts = balance.pullPendingMovements();
      balance.pullDomainEvents();

      let movementId: string | null = null;
      let quantityDelta = 0;

      if (drafts.length > 0) {
        await this.balances.save(tenantId, balance, expectedVersion);
        const draft = drafts[0];
        if (!draft) {
          throw new Error('Expected a movement draft after adjust');
        }
        movementId = this.ids.generate();
        quantityDelta = draft.quantityDelta;
        await this.movements.insert(tenantId, {
          id: movementId,
          tenantId,
          productId,
          locationId,
          type: draft.type,
          quantityDelta: draft.quantityDelta,
          resultingQuantity: draft.resultingQuantity,
          reason: draft.reason,
          idempotencyKeyId: claim.record.id,
          linkedMovementId: null,
          occurredAt: now,
          createdBy: userId,
        });
      }

      const output: AdjustStockOutput = {
        balanceId: balance.id,
        productId: balance.productId,
        locationId: balance.locationId,
        onHandQuantity: balance.onHand.value,
        reservedQuantity: balance.reserved.value,
        availableQuantity: balance.available.value,
        version: balance.version,
        movementId,
        quantityDelta,
      };

      await this.idempotencyKeys.complete(tenantId, claim.record.id, 200, output);
      return output;
    });
  }
}

function hashAdjustRequest(input: AdjustStockInput): string {
  const canonical = JSON.stringify({
    productId: input.productId,
    locationId: input.locationId,
    targetOnHand: input.targetOnHand,
    reason: input.reason,
  });
  return createHash('sha256').update(canonical).digest('hex');
}

function parseAdjustStockOutput(body: unknown): AdjustStockOutput {
  const parsed = adjustStockOutputSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error('Stored idempotent response is corrupt');
  }
  return parsed.data;
}
