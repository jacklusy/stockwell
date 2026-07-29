import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Allow mutual transfer movement links in one transaction.
 * Without DEFERRABLE, inserting A→B and B→A links fails the FK mid-statement.
 */
export class DeferStockMovementLinkedFk1735600000000 implements MigrationInterface {
  name = 'DeferStockMovementLinkedFk1735600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "stock_movements" DROP CONSTRAINT IF EXISTS "fk_stock_movements_linked"`,
    );
    await queryRunner.query(`
      ALTER TABLE "stock_movements"
        ADD CONSTRAINT "fk_stock_movements_linked"
        FOREIGN KEY ("linked_movement_id")
        REFERENCES "stock_movements"("id")
        ON DELETE SET NULL
        DEFERRABLE INITIALLY DEFERRED
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "stock_movements" DROP CONSTRAINT IF EXISTS "fk_stock_movements_linked"`,
    );
    await queryRunner.query(`
      ALTER TABLE "stock_movements"
        ADD CONSTRAINT "fk_stock_movements_linked"
        FOREIGN KEY ("linked_movement_id")
        REFERENCES "stock_movements"("id")
        ON DELETE SET NULL
    `);
  }
}
