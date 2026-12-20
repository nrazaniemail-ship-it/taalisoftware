import { describe, expect, it } from 'vitest';
import { parseTrustProxy } from './trust-proxy';

describe('parseTrustProxy', () => {
  it('defaults to trusting nothing', () => {
    expect(parseTrustProxy(undefined)).toBe(false);
    expect(parseTrustProxy('')).toBe(false);
    expect(parseTrustProxy('false')).toBe(false);
  });
  it('accepts hop counts', () => {
    expect(parseTrustProxy('1')).toBe(1);
    expect(parseTrustProxy(' 2 ')).toBe(2);
    expect(() => parseTrustProxy('0')).toThrow();
    expect(() => parseTrustProxy('11')).toThrow();
  });
  it('accepts address lists and keywords', () => {
    expect(parseTrustProxy('172.16.0.0/12, 10.0.0.1')).toEqual(['172.16.0.0/12', '10.0.0.1']);
    expect(parseTrustProxy('loopback,::1')).toEqual(['loopback', '::1']);
  });
  it('rejects true and garbage', () => {
    expect(() => parseTrustProxy('true')).toThrow(/unsafe/);
    expect(() => parseTrustProxy('evil; drop')).toThrow();
  });
});
