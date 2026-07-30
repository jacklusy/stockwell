import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type Repository } from 'typeorm';

import type { TenantId } from '@/shared/domain/branded-ids';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type {
  StockMovementRecord,
  StockMovementRepository,
} from '@/modules/inventory/domain/repositories/stock-movement.repository';

import { StockMovementOrmEntity } from '../entities/stock-movement.orm-entity';

@Injectable()
export class TypeOrmStockMovementRepository implements StockMovementRepository {
  constructor(
    @InjectRepository(StockMovementOrmEntity)
    private readonly repo: Repository<StockMovementOrmEntity>,
  ) {}

  private get repository(): Repository<StockMovementOrmEntity> {
    return getCurrentEntityManager()?.getRepository(StockMovementOrmEntity) ?? this.repo;
  }

  async insert(tenantId: TenantId, movement: StockMovementRecord): Promise<void> {
    if (movement.tenantId !== tenantId) {
      throw new Error('Tenant mismatch when inserting stock movement');
    }

    await this.repository.insert({
      id: movement.id,
      tenantId: movement.tenantId,
      productId: movement.productId,
      locationId: movement.locationId,
      type: movement.type,
      quantityDelta: movement.quantityDelta.toFixed(3),
      resultingQuantity: movement.resultingQuantity.toFixed(3),
      referenceType: null,
      referenceId: null,
      linkedMovementId: movement.linkedMovementId,
      reason: movement.reason,
      idempotencyKeyId: movement.idempotencyKeyId,
      occurredAt: movement.occurredAt,
      createdBy: movement.createdBy,
    });
  }

  async countByTenant(tenantId: TenantId): Promise<number> {
    return this.repository.count({ where: { tenantId } });
  }
}
