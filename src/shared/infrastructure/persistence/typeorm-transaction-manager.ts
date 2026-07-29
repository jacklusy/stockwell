import { AsyncLocalStorage } from 'node:async_hooks';

import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager, type QueryRunner } from 'typeorm';

import { getRequestContext } from '@/shared/application/context/request-context';
import type { TransactionManager } from '@/shared/application/ports/transaction-manager.port';

const transactionStore = new AsyncLocalStorage<QueryRunner>();

export function getCurrentQueryRunner(): QueryRunner | undefined {
  return transactionStore.getStore();
}

export function getCurrentEntityManager(): EntityManager | undefined {
  return transactionStore.getStore()?.manager;
}

@Injectable()
export class TypeOrmTransactionManager implements TransactionManager {
  constructor(private readonly dataSource: DataSource) {}

  async runInTransaction<T>(work: () => Promise<T>): Promise<T> {
    const existing = transactionStore.getStore();
    if (existing) {
      return work();
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const tenantId = getRequestContext()?.tenantId;
      if (tenantId) {
        // RLS backstop for high-risk tables (stock_*) once those migrations land.
        await queryRunner.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
      }

      const result = await transactionStore.run(queryRunner, work);
      await queryRunner.commitTransaction();
      return result;
    } catch (error: unknown) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
