import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateStockBalances1735300000000 implements MigrationInterface {
  name = 'CreateStockBalances1735300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "stock_balances" (
        "id" uuid NOT NULL,
        "tenant_id" uuid NOT NULL,
        "product_id" uuid NOT NULL,
        "location_id" uuid NOT NULL,
        "on_hand_quantity" numeric(14,3) NOT NULL DEFAULT 0,
        "reserved_quantity" numeric(14,3) NOT NULL DEFAULT 0,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "created_by" uuid NULL,
        "updated_by" uuid NULL,
        CONSTRAINT "PK_stock_balances" PRIMARY KEY ("id"),
        CONSTRAINT "uq_stock_balances_product_location"
          UNIQUE ("tenant_id", "product_id", "location_id"),
        CONSTRAINT "chk_stock_balances_on_hand_non_negative"
          CHECK ("on_hand_quantity" >= 0),
        CONSTRAINT "chk_stock_balances_reserved_non_negative"
          CHECK ("reserved_quantity" >= 0),
        CONSTRAINT "chk_stock_balances_reserved_lte_on_hand"
          CHECK ("reserved_quantity" <= "on_hand_quantity"),
        CONSTRAINT "fk_stock_balances_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_stock_balances_product" FOREIGN KEY ("product_id")
          REFERENCES "products"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_stock_balances_location" FOREIGN KEY ("location_id")
          REFERENCES "locations"("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_stock_balances_tenant_product"
        ON "stock_balances" ("tenant_id", "product_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_stock_balances_tenant_location"
        ON "stock_balances" ("tenant_id", "location_id")
    `);

    await queryRunner.query(`ALTER TABLE "stock_balances" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "stock_balances" FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(`
      CREATE POLICY "tenant_isolation_stock_balances" ON "stock_balances"
        USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
        WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP POLICY IF EXISTS "tenant_isolation_stock_balances" ON "stock_balances"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_balances_tenant_location"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_balances_tenant_product"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "stock_balances"`);
  }
}
