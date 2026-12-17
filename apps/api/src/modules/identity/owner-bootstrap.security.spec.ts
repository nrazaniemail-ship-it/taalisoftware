import { describe, expect, it } from 'vitest';
import { isStrongBootstrapSecret, matchesBootstrapSecret } from './owner-bootstrap.security';

describe('owner bootstrap secret validation', () => {
  it('requires at least 32 UTF-8 bytes', () => {
    expect(isStrongBootstrapSecret('short')).toBe(false);
    expect(isStrongBootstrapSecret('x'.repeat(32))).toBe(true);
    expect(isStrongBootstrapSecret(undefined)).toBe(false);
  });

  it('compares valid secrets and rejects missing or mismatched values', () => {
    const expected = 'a'.repeat(48);
    expect(matchesBootstrapSecret(expected, expected)).toBe(true);
    expect(matchesBootstrapSecret(expected, 'b'.repeat(48))).toBe(false);
    expect(matchesBootstrapSecret(expected, undefined)).toBe(false);
    expect(matchesBootstrapSecret('short', 'short')).toBe(false);
  });
});
