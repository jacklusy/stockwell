import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type Repository } from 'typeorm';

import type { LocationId, ProductId, TenantId } from '@/shared/domain/branded-ids';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type {
  ReservationId,
  StockReservation,
} from '@/modules/inventory/domain/entities/stock-reservation.entity';
import type { StockReservationRepository } from '@/modules/inventory/domain/repositories/stock-reservation.repository';

import { StockReservationOrmEntity } from '../entities/stock-reservation.orm-entity';
import { StockReservationMapper } from '../mappers/stock-reservation.mapper';

@Injectable()
export class TypeOrmStockReservationRepository implements StockReservationRepository {
  constructor(
    @InjectRepository(StockReservationOrmEntity)
    private readonly repo: Repository<StockReservationOrmEntity>,
  ) {}

  private get repository(): Repository<StockReservationOrmEntity> {
    return getCurrentEntityManager()?.getRepository(StockReservationOrmEntity) ?? this.repo;
  }

  async save(tenantId: TenantId, reservation: StockReservation): Promise<void> {
    if (reservation.tenantId !== tenantId) {
      throw new Error('Tenant mismatch when saving reservation');
    }
    await this.repository.save(StockReservationMapper.toOrm(reservation));
  }

  async findById(tenantId: TenantId, id: ReservationId): Promise<StockReservation | null> {
    const row = await this.repository.findOne({ where: { id, tenantId } });
    return row ? StockReservationMapper.toDomain(row) : null;
  }

  async sumActiveQuantity(
    tenantId: TenantId,
    productId: ProductId,
    locationId: LocationId,
  ): Promise<number> {
    const result: { sum: string | null } | undefined = await this.repository
      .createQueryBuilder('r')
      .select('COALESCE(SUM(r.quantity), 0)', 'sum')
      .where('r.tenant_id = :tenantId', { tenantId })
      .andWhere('r.product_id = :productId', { productId })
      .andWhere('r.location_id = :locationId', { locationId })
      .andWhere('r.status = :status', { status: 'ACTIVE' })
      .getRawOne();

    return Number(result?.sum ?? 0);
  }
}
