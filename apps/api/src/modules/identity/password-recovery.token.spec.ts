import { describe, expect, it } from 'vitest';
import { generateResetToken, hashResetToken } from './password-recovery.service';

describe('password reset tokens', () => {
  it('are 256-bit base64url values with a distinct SHA-256 hash', () => {
    const a = generateResetToken();
    const b = generateResetToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
    expect(hashResetToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashResetToken(a)).not.toBe(a);
    expect(hashResetToken(a)).toBe(hashResetToken(a));
  });
});
