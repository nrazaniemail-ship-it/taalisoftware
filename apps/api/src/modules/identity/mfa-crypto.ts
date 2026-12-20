import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/** Parses a 32-byte key given as 64 hex chars or base64. Returns null if unusable. */
export function parseMfaKey(value: string | undefined): Buffer | null {
  if (!value) return null;
  const text = value.trim();
  if (/^[0-9a-fA-F]{64}$/.test(text)) return Buffer.from(text, 'hex');
  try {
    const raw = Buffer.from(text, 'base64');
    return raw.length === 32 ? raw : null;
  } catch {
    return null;
  }
}

export function encryptSecret(key: Buffer, plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString('base64')).join('.');
}

export function decryptSecret(key: Buffer, encoded: string): string {
  const [iv, tag, body] = encoded.split('.').map((part) => Buffer.from(part, 'base64'));
  if (!iv || !tag || !body || iv.length !== 12 || tag.length !== 16) throw new Error('Invalid secret payload');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
