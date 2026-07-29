import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { asUserId } from '@/shared/domain/branded-ids';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type {
  RefreshTokenRecord,
  RefreshTokenRepository,
} from '@/modules/identity/domain/repositories/refresh-token.repository';

import { RefreshTokenOrmEntity } from '../entities/refresh-token.orm-entity';

@Injectable()
export class TypeOrmRefreshTokenRepository implements RefreshTokenRepository {
  constructor(
    @InjectRepository(RefreshTokenOrmEntity)
    private readonly repo: Repository<RefreshTokenOrmEntity>,
  ) {}

  private get repository(): Repository<RefreshTokenOrmEntity> {
    return getCurrentEntityManager()?.getRepository(RefreshTokenOrmEntity) ?? this.repo;
  }

  async save(token: RefreshTokenRecord): Promise<void> {
    const orm = new RefreshTokenOrmEntity();
    orm.id = token.id;
    orm.userId = token.userId;
    orm.tokenHash = token.tokenHash;
    orm.expiresAt = token.expiresAt;
    orm.revokedAt = token.revokedAt;
    orm.replacedById = token.replacedById;
    orm.createdAt = token.createdAt;
    await this.repository.save(orm);
  }

  async findByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const row = await this.repository.findOne({ where: { tokenHash } });
    return row ? this.toRecord(row) : null;
  }

  async findById(id: string): Promise<RefreshTokenRecord | null> {
    const row = await this.repository.findOne({ where: { id } });
    return row ? this.toRecord(row) : null;
  }

  /**
   * Reuse of a revoked token is treated as theft: revoke every non-revoked
   * token for that user (the whole rotation chain).
   */
  async revokeChainFrom(tokenId: string, revokedAt: Date): Promise<void> {
    const start = await this.repository.findOne({ where: { id: tokenId } });
    if (!start) {
      return;
    }

    await this.repository.update({ userId: start.userId, revokedAt: IsNull() }, { revokedAt });
  }

  private toRecord(row: RefreshTokenOrmEntity): RefreshTokenRecord {
    return {
      id: row.id,
      userId: asUserId(row.userId),
      tokenHash: row.tokenHash,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      replacedById: row.replacedById,
      createdAt: row.createdAt,
    };
  }
}
