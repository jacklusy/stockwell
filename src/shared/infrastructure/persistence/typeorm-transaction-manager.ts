import { AsyncLocalStorage } from 'node:async_hooks';

import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager, type QueryRunner } from 'typeorm';

import type { TransactionManager } from '@/shared/application/ports/transaction-manager.port';

/**
 * AsyncLocalStorage-backed transaction scope so repositories can join
 * the ambient query runner without the use case passing it explicitly.
 */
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
