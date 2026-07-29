import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateStockMovements1735500000000 implements MigrationInterface {
  name = 'CreateStockMovements1735500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "stock_movements" (
        "id" uuid NOT NULL,
        "tenant_id" uuid NOT NULL,
        "product_id" uuid NOT NULL,
        "location_id" uuid NOT NULL,
        "type" text NOT NULL,
        "quantity_delta" numeric(14,3) NOT NULL,
        "resulting_quantity" numeric(14,3) NOT NULL,
        "reference_type" text NULL,
        "reference_id" uuid NULL,
        "linked_movement_id" uuid NULL,
        "reason" text NULL,
        "idempotency_key_id" uuid NULL,
        "occurred_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "created_by" uuid NULL,
        CONSTRAINT "PK_stock_movements" PRIMARY KEY ("id"),
        CONSTRAINT "chk_stock_movements_type"
          CHECK ("type" IN ('RECEIPT', 'ISSUE', 'ADJUSTMENT', 'TRANSFER_OUT', 'TRANSFER_IN')),
        CONSTRAINT "chk_stock_movements_quantity_delta_nonzero"
          CHECK ("quantity_delta" <> 0),
        CONSTRAINT "fk_stock_movements_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_stock_movements_product" FOREIGN KEY ("product_id")
          REFERENCES "products"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_stock_movements_location" FOREIGN KEY ("location_id")
          REFERENCES "locations"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_stock_movements_linked" FOREIGN KEY ("linked_movement_id")
          REFERENCES "stock_movements"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_stock_movements_idempotency" FOREIGN KEY ("idempotency_key_id")
          REFERENCES "idempotency_keys"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_stock_movements_tenant_product_time"
        ON "stock_movements" ("tenant_id", "product_id", "occurred_at" DESC)
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_stock_movements_tenant_time"
        ON "stock_movements" ("tenant_id", "occurred_at" DESC)
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_stock_movements_reference"
        ON "stock_movements" ("tenant_id", "reference_type", "reference_id")
        WHERE "reference_id" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION prevent_stock_movement_mutation()
      RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'stock_movements is append-only: % is not allowed', TG_OP
          USING ERRCODE = 'integrity_constraint_violation';
      END;
      $$ LANGUAGE plpgsql
    `);

    await queryRunner.query(`
      CREATE TRIGGER trg_stock_movements_immutable
        BEFORE UPDATE OR DELETE ON "stock_movements"
        FOR EACH ROW
        EXECUTE FUNCTION prevent_stock_movement_mutation()
    `);

    await queryRunner.query(`ALTER TABLE "stock_movements" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "stock_movements" FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(`
      CREATE POLICY "tenant_isolation_stock_movements" ON "stock_movements"
        USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
        WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP POLICY IF EXISTS "tenant_isolation_stock_movements" ON "stock_movements"`,
    );
    await queryRunner.query(`DROP TRIGGER IF EXISTS trg_stock_movements_immutable ON "stock_movements"`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS prevent_stock_movement_mutation`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_movements_reference"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_movements_tenant_time"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_movements_tenant_product_time"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "stock_movements"`);
  }
}
