import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBotCycles1764590400000 implements MigrationInterface {
  name = 'CreateBotCycles1764590400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "bot_cycles" (
        "id" uuid PRIMARY KEY,
        "bot" varchar(64) NOT NULL,
        "status" varchar(16) NOT NULL,
        "phase" varchar(32),
        "started_at" timestamptz NOT NULL,
        "finished_at" timestamptz,
        "last_report_at" timestamptz NOT NULL,
        "total" integer,
        "processed" integer NOT NULL DEFAULT 0,
        "sent" integer NOT NULL DEFAULT 0,
        "already_processed" integer NOT NULL DEFAULT 0,
        "not_found" integer NOT NULL DEFAULT 0,
        "failed" integer NOT NULL DEFAULT 0,
        "last_error" text,
        "cron" varchar(64)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_bot_cycles_bot_started_at" ON "bot_cycles" ("bot", "started_at" DESC)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "bot_cycles"`);
  }
}
