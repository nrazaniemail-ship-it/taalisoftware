import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret, parseMfaKey } from './mfa-crypto';

describe('mfa-crypto', () => {
  const key = Buffer.alloc(32, 7);
  it('round-trips and uses a fresh IV each time', () => {
    const a = encryptSecret(key, 'JBSWY3DPEHPK3PXP');
    const b = encryptSecret(key, 'JBSWY3DPEHPK3PXP');
    expect(a).not.toBe(b);
    expect(decryptSecret(key, a)).toBe('JBSWY3DPEHPK3PXP');
  });
  it('fails with a wrong key or tampered data', () => {
    const enc = encryptSecret(key, 'secret');
    expect(() => decryptSecret(Buffer.alloc(32, 8), enc)).toThrow();
    const [iv, tag, body] = enc.split('.');
    expect(() => decryptSecret(key, `${iv}.${tag}.${Buffer.from('x').toString('base64')}`)).toThrow();
    expect(body).toBeTruthy();
  });
  it('parses hex and base64 keys, rejects bad ones', () => {
    expect(parseMfaKey('ab'.repeat(32))?.length).toBe(32);
    expect(parseMfaKey(Buffer.alloc(32, 1).toString('base64'))?.length).toBe(32);
    expect(parseMfaKey('short')).toBeNull();
    expect(parseMfaKey(undefined)).toBeNull();
  });
});
