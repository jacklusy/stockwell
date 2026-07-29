export const TRANSACTION_MANAGER = Symbol('TRANSACTION_MANAGER');

export interface TransactionManager {
  /**
   * Runs `work` inside a single database transaction.
   * The use case owns the transaction boundary — never the repository.
   */
  runInTransaction<T>(work: () => Promise<T>): Promise<T>;
}
