import { describe, expect, it } from 'vitest';
import {
  generateSessionToken,
  hashSessionToken,
} from './native-session-token';

describe('Native session token utilities', () => {
  it('generates a cryptographically random 32-byte token', () => {
    const token = generateSessionToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  });

  it('generates different tokens for separate calls', () => {
    expect(generateSessionToken()).not.toBe(generateSessionToken());
  });

  it('returns a 64-character lowercase SHA-256 digest', () => {
    expect(hashSessionToken('test-token')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('returns the same digest for the same token', () => {
    const token = generateSessionToken();

    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
  });

  it('returns different digests for different tokens', () => {
    expect(hashSessionToken('token-a')).not.toBe(
      hashSessionToken('token-b'),
    );
  });

  it('matches the standard SHA-256 test vector', () => {
    expect(hashSessionToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
