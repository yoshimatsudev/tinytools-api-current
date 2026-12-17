import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Pauses set on the web panel: a whole bot (scope "all") or one marketplace
 * of a bot (scope "shopee", "tiktok"...). A row means "paused"; resuming
 * deletes it. Also counts, per cycle, the invoices left pending on Tiny
 * because their marketplace was paused.
 */
export class CreateBotPauses1765980000000 implements MigrationInterface {
  name = 'CreateBotPauses1765980000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "bot_pauses" (
        "bot" varchar(64) NOT NULL,
        "scope" varchar(32) NOT NULL,
        "paused_at" timestamptz NOT NULL DEFAULT now(),
        "paused_by" varchar(255),
        PRIMARY KEY ("bot", "scope")
      )
    `);
    await queryRunner.query(
      `ALTER TABLE "bot_cycles" ADD COLUMN IF NOT EXISTS "skipped" jsonb`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bot_cycles" DROP COLUMN IF EXISTS "skipped"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "bot_pauses"`);
  }
}
