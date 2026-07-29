import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateStockReservations1735700000000 implements MigrationInterface {
  name = 'CreateStockReservations1735700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "stock_reservations" (
        "id" uuid NOT NULL,
        "tenant_id" uuid NOT NULL,
        "product_id" uuid NOT NULL,
        "location_id" uuid NOT NULL,
        "quantity" numeric(14,3) NOT NULL,
        "status" text NOT NULL,
        "reference_type" text NULL,
        "reference_id" uuid NULL,
        "expires_at" TIMESTAMPTZ NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "created_by" uuid NULL,
        "updated_by" uuid NULL,
        CONSTRAINT "PK_stock_reservations" PRIMARY KEY ("id"),
        CONSTRAINT "chk_stock_reservations_quantity_positive"
          CHECK ("quantity" > 0),
        CONSTRAINT "chk_stock_reservations_status"
          CHECK ("status" IN ('ACTIVE', 'RELEASED', 'CONSUMED')),
        CONSTRAINT "fk_stock_reservations_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_stock_reservations_product" FOREIGN KEY ("product_id")
          REFERENCES "products"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_stock_reservations_location" FOREIGN KEY ("location_id")
          REFERENCES "locations"("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_stock_reservations_tenant_product_status"
        ON "stock_reservations" ("tenant_id", "product_id", "status")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_stock_reservations_tenant_location_status"
        ON "stock_reservations" ("tenant_id", "location_id", "status")
        WHERE "status" = 'ACTIVE'
    `);

    await queryRunner.query(`ALTER TABLE "stock_reservations" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "stock_reservations" FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(`
      CREATE POLICY "tenant_isolation_stock_reservations" ON "stock_reservations"
        USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
        WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP POLICY IF EXISTS "tenant_isolation_stock_reservations" ON "stock_reservations"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_reservations_tenant_location_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_reservations_tenant_product_status"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "stock_reservations"`);
  }
}
