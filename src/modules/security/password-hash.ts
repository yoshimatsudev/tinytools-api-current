import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'crypto';

const PREFIX = 'scrypt$';
const KEY_LENGTH = 64;

function scrypt(password: string, salt: Buffer, keyLength: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCallback(password, salt, keyLength, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}

/** True when the stored value is already a hash made by hashPassword(). */
export function isPasswordHash(stored: unknown): stored is string {
  return typeof stored === 'string' && stored.startsWith(PREFIX);
}

/** "scrypt$<salt base64>$<key base64>" */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEY_LENGTH);
  return `${PREFIX}${salt.toString('base64')}$${key.toString('base64')}`;
}

/**
 * Checks a password against what is stored in users.password. Accepts the
 * legacy plain-text values too, so users created by hand keep working (they
 * are hashed on their next login).
 */
export async function verifyPassword(
  password: string,
  stored: string | null | undefined,
): Promise<boolean> {
  if (typeof password !== 'string' || !stored) return false;

  if (!isPasswordHash(stored)) {
    const a = Buffer.from(password);
    const b = Buffer.from(stored);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  const [, saltBase64, keyBase64] = stored.split('$');
  if (!saltBase64 || !keyBase64) return false;
  const expected = Buffer.from(keyBase64, 'base64');
  const key = await scrypt(password, Buffer.from(saltBase64, 'base64'), expected.length);
  return key.length === expected.length && timingSafeEqual(key, expected);
}
