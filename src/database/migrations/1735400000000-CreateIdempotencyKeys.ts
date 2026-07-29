import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateIdempotencyKeys1735400000000 implements MigrationInterface {
  name = 'CreateIdempotencyKeys1735400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "idempotency_keys" (
        "id" uuid NOT NULL,
        "tenant_id" uuid NOT NULL,
        "key" text NOT NULL,
        "endpoint" text NOT NULL,
        "request_hash" text NOT NULL,
        "response_status" integer NULL,
        "response_body" jsonb NULL,
        "state" text NOT NULL,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_idempotency_keys" PRIMARY KEY ("id"),
        CONSTRAINT "uq_idempotency_tenant_key_endpoint"
          UNIQUE ("tenant_id", "key", "endpoint"),
        CONSTRAINT "chk_idempotency_state"
          CHECK ("state" IN ('IN_PROGRESS', 'COMPLETED')),
        CONSTRAINT "fk_idempotency_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_idempotency_expiry" ON "idempotency_keys" ("expires_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_idempotency_expiry"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "idempotency_keys"`);
  }
}
