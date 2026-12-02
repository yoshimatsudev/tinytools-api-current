import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

/**
 * Reversible encryption for secrets the API must use in clear text later
 * (the Tiny account password). AES-256-GCM with a key taken from the
 * TINY_PASSWORD_KEY env var.
 *
 * Values without the prefix are legacy plain text and are returned as they
 * are, so the API keeps working while the database still has old rows.
 */
const PREFIX = 'enc:v1:';

export class SecretBoxKeyMissingError extends Error {
  constructor() {
    super('TINY_PASSWORD_KEY is not set: cannot decrypt the stored Tiny password');
  }
}

function keyFrom(secret: string): Buffer {
  return createHash('sha256').update(secret, 'utf8').digest();
}

export function isEncrypted(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

/** Encrypts when a key is configured; without a key keeps the old behaviour. */
export function encryptSecret(plain: string, secret: string | undefined): string {
  if (!secret || plain === null || plain === undefined || isEncrypted(plain)) {
    return plain;
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyFrom(secret), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${data.toString('base64')}`;
}

export function decryptSecret(stored: string, secret: string | undefined): string {
  if (!isEncrypted(stored)) return stored;
  if (!secret) throw new SecretBoxKeyMissingError();

  const [ivBase64, tagBase64, dataBase64] = stored.slice(PREFIX.length).split(':');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    keyFrom(secret),
    Buffer.from(ivBase64, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(tagBase64, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataBase64, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}
