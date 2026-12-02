import { MigrationInterface, QueryRunner } from 'typeorm';

/** Invoices refused by Tiny because of their data (need a manual fix). */
export class AddBotCycleAttention1764650000000 implements MigrationInterface {
  name = 'AddBotCycleAttention1764650000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bot_cycles" ADD COLUMN IF NOT EXISTS "rejected" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "bot_cycles" ADD COLUMN IF NOT EXISTS "attention" jsonb`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bot_cycles" DROP COLUMN IF EXISTS "attention"`);
    await queryRunner.query(`ALTER TABLE "bot_cycles" DROP COLUMN IF EXISTS "rejected"`);
  }
}
