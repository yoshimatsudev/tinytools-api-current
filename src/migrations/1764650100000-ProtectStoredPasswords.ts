import { MigrationInterface, QueryRunner } from 'typeorm';
import { hashPassword, isPasswordHash } from '../modules/security/password-hash';
import { encryptSecret, isEncrypted } from '../modules/security/secret-box';

/**
 * users.password (panel login) was stored in plain text: replace it with a
 * scrypt hash. users.tinyPassword must stay readable by the API (it logs in
 * on Tiny with it), so it is encrypted with TINY_PASSWORD_KEY instead — only
 * when that key is configured, otherwise it is left as it is.
 *
 * Not reversible: the plain-text passwords are gone after this runs.
 */
export class ProtectStoredPasswords1764650100000 implements MigrationInterface {
  name = 'ProtectStoredPasswords1764650100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const tinyKey = process.env.TINY_PASSWORD_KEY || undefined;
    const users: { id: number; password: string | null; tinyPassword: string | null }[] =
      await queryRunner.query(`SELECT "id", "password", "tinyPassword" FROM "users"`);

    let hashed = 0;
    let encrypted = 0;
    for (const user of users) {
      if (user.password && !isPasswordHash(user.password)) {
        await queryRunner.query(`UPDATE "users" SET "password" = $1 WHERE "id" = $2`, [
          await hashPassword(user.password),
          user.id,
        ]);
        hashed++;
      }
      if (tinyKey && user.tinyPassword && !isEncrypted(user.tinyPassword)) {
        await queryRunner.query(`UPDATE "users" SET "tinyPassword" = $1 WHERE "id" = $2`, [
          encryptSecret(user.tinyPassword, tinyKey),
          user.id,
        ]);
        encrypted++;
      }
    }

    console.log(
      `[migration] users: ${hashed} panel password(s) hashed, ${encrypted} Tiny password(s) encrypted` +
        (tinyKey ? '' : ' (TINY_PASSWORD_KEY not set, Tiny passwords left as they were)'),
    );
  }

  public async down(): Promise<void> {
    // Hashes cannot be turned back into passwords.
  }
}
