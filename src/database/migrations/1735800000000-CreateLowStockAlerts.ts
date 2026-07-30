import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Durable low-stock alert ledger so re-running the BullMQ job does not
 * emit duplicate alerts for the same tenant/product/day (R-07).
 */
export class CreateLowStockAlerts1735800000000 implements MigrationInterface {
  name = 'CreateLowStockAlerts1735800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "low_stock_alerts" (
        "id" uuid NOT NULL,
        "tenant_id" uuid NOT NULL,
        "product_id" uuid NOT NULL,
        "alert_day" date NOT NULL,
        "on_hand_quantity" numeric(18,3) NOT NULL,
        "reorder_point" numeric(18,3) NOT NULL,
        "correlation_id" character varying(128) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_low_stock_alerts" PRIMARY KEY ("id"),
        CONSTRAINT "FK_low_stock_alerts_tenant"
          FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_low_stock_alerts_product"
          FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_low_stock_alerts_tenant_product_day"
          UNIQUE ("tenant_id", "product_id", "alert_day")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_low_stock_alerts_tenant_day" ON "low_stock_alerts" ("tenant_id", "alert_day")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_low_stock_alerts_tenant_day"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "low_stock_alerts"`);
  }
}
