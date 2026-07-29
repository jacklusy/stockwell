import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateWarehousesLocationsProducts1735200000000 implements MigrationInterface {
  name = 'CreateWarehousesLocationsProducts1735200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS citext`);

    await queryRunner.query(`
      CREATE TABLE "warehouses" (
        "id" uuid NOT NULL,
        "tenant_id" uuid NOT NULL,
        "code" citext NOT NULL,
        "name" text NOT NULL,
        "address" jsonb NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "created_by" uuid NULL,
        "updated_by" uuid NULL,
        "deleted_at" TIMESTAMPTZ NULL,
        CONSTRAINT "PK_warehouses" PRIMARY KEY ("id"),
        CONSTRAINT "fk_warehouses_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_warehouses_tenant_code"
        ON "warehouses" ("tenant_id", "code")
        WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "locations" (
        "id" uuid NOT NULL,
        "tenant_id" uuid NOT NULL,
        "warehouse_id" uuid NOT NULL,
        "code" citext NOT NULL,
        "zone" text NULL,
        "is_pickable" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "created_by" uuid NULL,
        "updated_by" uuid NULL,
        "deleted_at" TIMESTAMPTZ NULL,
        CONSTRAINT "PK_locations" PRIMARY KEY ("id"),
        CONSTRAINT "fk_locations_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_locations_warehouse" FOREIGN KEY ("warehouse_id")
          REFERENCES "warehouses"("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_locations_warehouse_code"
        ON "locations" ("warehouse_id", "code")
        WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_locations_tenant_warehouse"
        ON "locations" ("tenant_id", "warehouse_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "products" (
        "id" uuid NOT NULL,
        "tenant_id" uuid NOT NULL,
        "sku" citext NOT NULL,
        "name" text NOT NULL,
        "unit_of_measure" text NOT NULL DEFAULT 'EACH',
        "reorder_point" numeric(14,3) NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "created_by" uuid NULL,
        "updated_by" uuid NULL,
        "deleted_at" TIMESTAMPTZ NULL,
        CONSTRAINT "PK_products" PRIMARY KEY ("id"),
        CONSTRAINT "chk_products_unit_of_measure"
          CHECK ("unit_of_measure" IN ('EACH', 'KG', 'LITRE', 'METRE')),
        CONSTRAINT "fk_products_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_products_tenant_sku"
        ON "products" ("tenant_id", "sku")
        WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_products_tenant_reorder"
        ON "products" ("tenant_id", "reorder_point")
        WHERE "reorder_point" IS NOT NULL AND "deleted_at" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_products_tenant_reorder"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_products_tenant_sku"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "products"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_locations_tenant_warehouse"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_locations_warehouse_code"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "locations"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_warehouses_tenant_code"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "warehouses"`);
  }
}
