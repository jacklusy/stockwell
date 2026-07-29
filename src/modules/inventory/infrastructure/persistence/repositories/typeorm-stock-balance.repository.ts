import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type Repository } from 'typeorm';

import { ConcurrencyConflictError } from '@/shared/application/errors/application-error';
import type { LocationId, ProductId, StockBalanceId, TenantId } from '@/shared/domain/branded-ids';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type { StockBalance } from '@/modules/inventory/domain/entities/stock-balance.entity';
import type { StockBalanceRepository } from '@/modules/inventory/domain/repositories/stock-balance.repository';

import { StockBalanceOrmEntity } from '../entities/stock-balance.orm-entity';
import { StockBalanceMapper } from '../mappers/stock-balance.mapper';

@Injectable()
export class TypeOrmStockBalanceRepository implements StockBalanceRepository {
  constructor(
    @InjectRepository(StockBalanceOrmEntity)
    private readonly repo: Repository<StockBalanceOrmEntity>,
  ) {}

  private get repository(): Repository<StockBalanceOrmEntity> {
    return getCurrentEntityManager()?.getRepository(StockBalanceOrmEntity) ?? this.repo;
  }

  async save(
    tenantId: TenantId,
    balance: StockBalance,
    expectedVersion: number,
  ): Promise<void> {
    if (balance.tenantId !== tenantId) {
      throw new Error('Tenant mismatch when saving stock balance');
    }

    const orm = StockBalanceMapper.toOrm(balance);

    if (expectedVersion === 0) {
      // First persist of a newly created aggregate.
      await this.repository.insert(orm);
      return;
    }

    const result = await this.repository
      .createQueryBuilder()
      .update(StockBalanceOrmEntity)
      .set({
        onHandQuantity: orm.onHandQuantity,
        reservedQuantity: orm.reservedQuantity,
        version: orm.version,
        updatedAt: orm.updatedAt,
      })
      .where('id = :id', { id: balance.id })
      .andWhere('tenant_id = :tenantId', { tenantId })
      .andWhere('version = :expectedVersion', { expectedVersion })
      .execute();

    if ((result.affected ?? 0) === 0) {
      throw new ConcurrencyConflictError('Stock balance was modified by another request', [
        { field: 'version', issue: 'conflict' },
      ]);
    }
  }

  async findById(tenantId: TenantId, id: StockBalanceId): Promise<StockBalance | null> {
    const row = await this.repository.findOne({ where: { id, tenantId } });
    return row ? StockBalanceMapper.toDomain(row) : null;
  }

  async findByProductAndLocation(
    tenantId: TenantId,
    productId: ProductId,
    locationId: LocationId,
  ): Promise<StockBalance | null> {
    const row = await this.repository.findOne({
      where: { tenantId, productId, locationId },
    });
    return row ? StockBalanceMapper.toDomain(row) : null;
  }

  async lockByIdsOrdered(
    tenantId: TenantId,
    orderedIds: readonly StockBalanceId[],
  ): Promise<StockBalance[]> {
    if (orderedIds.length === 0) {
      return [];
    }

    const rows = await this.repository
      .createQueryBuilder('b')
      .setLock('pessimistic_write')
      .where('b.tenant_id = :tenantId', { tenantId })
      .andWhere('b.id IN (:...ids)', { ids: [...orderedIds] })
      .orderBy('b.id', 'ASC')
      .getMany();

    if (rows.length !== orderedIds.length) {
      throw new ConcurrencyConflictError('One or more stock balances could not be locked', [
        { field: 'balanceId', issue: 'missing_or_changed' },
      ]);
    }

    return rows.map((row) => StockBalanceMapper.toDomain(row));
  }
}
