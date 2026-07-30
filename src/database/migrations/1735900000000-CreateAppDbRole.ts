import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Application connects as stockwell_app (NOSUPERUSER, NOBYPASSRLS) so FORCE RLS binds.
 * Migrations / admin continue to use the table-owner role (stockwell) via DATABASE_OWNER_URL.
 *
 * Local demo password matches compose (.env.example). Production should rotate via Secrets Manager.
 */
export class CreateAppDbRole1735900000000 implements MigrationInterface {
  name = 'CreateAppDbRole1735900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE ROLE stockwell_app WITH
          LOGIN
          PASSWORD 'stockwell'
          NOSUPERUSER
          NOBYPASSRLS
          NOCREATEDB
          NOCREATEROLE
          INHERIT;
      EXCEPTION WHEN duplicate_object THEN
        ALTER ROLE stockwell_app WITH LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE INHERIT;
      END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        EXECUTE format('GRANT CONNECT ON DATABASE %I TO stockwell_app', current_database());
      END $$
    `);
    await queryRunner.query(`GRANT USAGE ON SCHEMA public TO stockwell_app`);
    await queryRunner.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO stockwell_app`,
    );
    await queryRunner.query(
      `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO stockwell_app`,
    );
    await queryRunner.query(`
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO stockwell_app
    `);
    await queryRunner.query(`
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT USAGE, SELECT ON SEQUENCES TO stockwell_app
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      REVOKE ALL ON ALL TABLES IN SCHEMA public FROM stockwell_app
    `);
    await queryRunner.query(`
      REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM stockwell_app
    `);
    await queryRunner.query(`REVOKE USAGE ON SCHEMA public FROM stockwell_app`);
    await queryRunner.query(`DROP ROLE IF EXISTS stockwell_app`);
  }
}
