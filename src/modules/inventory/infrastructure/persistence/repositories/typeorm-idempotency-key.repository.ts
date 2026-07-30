import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type Repository } from 'typeorm';
import { z } from 'zod';

import { asTenantId, type TenantId } from '@/shared/domain/branded-ids';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type {
  ClaimIdempotencyResult,
  IdempotencyKeyRecord,
  IdempotencyKeyRepository,
} from '@/modules/inventory/domain/repositories/idempotency-key.repository';

import { IdempotencyKeyOrmEntity } from '../entities/idempotency-key.orm-entity';

const rawIdempotencyRowSchema = z.object({
  id: z.string(),
  tenant_id: z.string().optional(),
  tenantId: z.string().optional(),
  key: z.string(),
  endpoint: z.string(),
  request_hash: z.string().optional(),
  requestHash: z.string().optional(),
  response_status: z.union([z.number(), z.null()]).optional(),
  responseStatus: z.union([z.number(), z.null()]).optional(),
  response_body: z.unknown().optional(),
  responseBody: z.unknown().optional(),
  state: z.string(),
  expires_at: z.union([z.string(), z.date()]).optional(),
  expiresAt: z.union([z.string(), z.date()]).optional(),
  created_at: z.union([z.string(), z.date()]).optional(),
  createdAt: z.union([z.string(), z.date()]).optional(),
});

@Injectable()
export class TypeOrmIdempotencyKeyRepository implements IdempotencyKeyRepository {
  constructor(
    @InjectRepository(IdempotencyKeyOrmEntity)
    private readonly repo: Repository<IdempotencyKeyOrmEntity>,
  ) {}

  private get repository(): Repository<IdempotencyKeyOrmEntity> {
    return getCurrentEntityManager()?.getRepository(IdempotencyKeyOrmEntity) ?? this.repo;
  }

  async claim(
    tenantId: TenantId,
    params: {
      id: string;
      key: string;
      endpoint: string;
      requestHash: string;
      expiresAt: Date;
      createdAt: Date;
    },
  ): Promise<ClaimIdempotencyResult> {
    const rows: unknown[] = await this.repository.query(
      `
      INSERT INTO idempotency_keys
        (id, tenant_id, key, endpoint, request_hash, response_status, response_body, state, expires_at, created_at)
      VALUES
        ($1, $2, $3, $4, $5, NULL, NULL, 'IN_PROGRESS', $6, $7)
      ON CONFLICT (tenant_id, key, endpoint) DO NOTHING
      RETURNING *
      `,
      [
        params.id,
        tenantId,
        params.key,
        params.endpoint,
        params.requestHash,
        params.expiresAt,
        params.createdAt,
      ],
    );

    const inserted = rows[0];
    if (inserted !== undefined) {
      return { kind: 'acquired', record: this.toRecord(normaliseRow(inserted)) };
    }

    const existing = await this.repository
      .createQueryBuilder('k')
      .setLock('pessimistic_write')
      .where('k.tenant_id = :tenantId', { tenantId })
      .andWhere('k.key = :key', { key: params.key })
      .andWhere('k.endpoint = :endpoint', { endpoint: params.endpoint })
      .getOne();

    if (!existing) {
      return this.claim(tenantId, params);
    }

    const record = this.toRecord(existing);
    if (existing.state === 'IN_PROGRESS') {
      return { kind: 'in_progress', record };
    }
    if (existing.requestHash === params.requestHash) {
      return { kind: 'replay', record };
    }
    return { kind: 'conflict', record };
  }

  async complete(
    tenantId: TenantId,
    id: string,
    responseStatus: number,
    responseBody: object,
  ): Promise<void> {
    await this.repository.query(
      `
      UPDATE idempotency_keys
      SET state = 'COMPLETED',
          response_status = $1,
          response_body = $2::jsonb
      WHERE id = $3 AND tenant_id = $4
      `,
      [responseStatus, JSON.stringify(responseBody), id, tenantId],
    );
  }

  private toRecord(row: IdempotencyKeyOrmEntity): IdempotencyKeyRecord {
    return {
      id: row.id,
      tenantId: asTenantId(row.tenantId),
      key: row.key,
      endpoint: row.endpoint,
      requestHash: row.requestHash,
      responseStatus: row.responseStatus,
      responseBody: row.responseBody,
      state: row.state,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
    };
  }
}

function normaliseRow(row: unknown): IdempotencyKeyOrmEntity {
  const parsed = rawIdempotencyRowSchema.safeParse(row);
  if (!parsed.success) {
    throw new Error('Unexpected idempotency key row shape');
  }

  const data = parsed.data;
  const tenantId = data.tenant_id ?? data.tenantId;
  const requestHash = data.request_hash ?? data.requestHash;
  const expiresAt = data.expires_at ?? data.expiresAt;
  const createdAt = data.created_at ?? data.createdAt;
  const responseStatus = data.response_status ?? data.responseStatus ?? null;
  const responseBodyRaw = data.response_body ?? data.responseBody ?? null;

  if (!tenantId || !requestHash || !expiresAt || !createdAt) {
    throw new Error('Unexpected idempotency key row shape');
  }

  return {
    id: data.id,
    tenantId,
    key: data.key,
    endpoint: data.endpoint,
    requestHash,
    responseStatus,
    responseBody:
      responseBodyRaw !== null && typeof responseBodyRaw === 'object' ? responseBodyRaw : null,
    state: data.state === 'COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS',
    expiresAt: new Date(expiresAt),
    createdAt: new Date(createdAt),
  };
}
