import { hashPassword, isPasswordHash, verifyPassword } from './password-hash';
import {
  decryptSecret,
  encryptSecret,
  isEncrypted,
  SecretBoxKeyMissingError,
} from './secret-box';

describe('password-hash', () => {
  it('hashes and verifies a password', async () => {
    const hash = await hashPassword('s3nh@ forte');
    expect(isPasswordHash(hash)).toBe(true);
    expect(hash).not.toContain('s3nh@');
    await expect(verifyPassword('s3nh@ forte', hash)).resolves.toBe(true);
    await expect(verifyPassword('s3nh@ fraca', hash)).resolves.toBe(false);
  });

  it('uses a new salt every time', async () => {
    expect(await hashPassword('x')).not.toEqual(await hashPassword('x'));
  });

  it('still accepts legacy plain-text passwords', async () => {
    await expect(verifyPassword('asd123', 'asd123')).resolves.toBe(true);
    await expect(verifyPassword('asd124', 'asd123')).resolves.toBe(false);
    await expect(verifyPassword('asd12', 'asd123')).resolves.toBe(false);
  });

  it('rejects empty or malformed values', async () => {
    await expect(verifyPassword('x', null)).resolves.toBe(false);
    await expect(verifyPassword('x', '')).resolves.toBe(false);
    await expect(verifyPassword(undefined as any, 'x')).resolves.toBe(false);
    await expect(verifyPassword('x', 'scrypt$')).resolves.toBe(false);
  });
});

describe('secret-box', () => {
  const key = 'k'.repeat(40);

  it('round-trips a secret', () => {
    const stored = encryptSecret('Senha#Tiny1', key);
    expect(isEncrypted(stored)).toBe(true);
    expect(stored).not.toContain('Senha');
    expect(decryptSecret(stored, key)).toBe('Senha#Tiny1');
  });

  it('keeps plain text when no key is configured', () => {
    expect(encryptSecret('Senha#Tiny1', undefined)).toBe('Senha#Tiny1');
    expect(encryptSecret('Senha#Tiny1', '')).toBe('Senha#Tiny1');
  });

  it('reads legacy plain-text values as they are', () => {
    expect(decryptSecret('Senha#Tiny1', key)).toBe('Senha#Tiny1');
    expect(decryptSecret('Senha#Tiny1', undefined)).toBe('Senha#Tiny1');
  });

  it('does not encrypt twice', () => {
    const stored = encryptSecret('a', key);
    expect(encryptSecret(stored, key)).toBe(stored);
  });

  it('fails loudly with a missing or wrong key', () => {
    const stored = encryptSecret('a', key);
    expect(() => decryptSecret(stored, undefined)).toThrow(SecretBoxKeyMissingError);
    expect(() => decryptSecret(stored, 'outra-chave')).toThrow();
  });
});
