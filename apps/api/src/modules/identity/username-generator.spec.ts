import { describe, expect, it } from 'vitest';
import { generateLoginUsername, normalizeLoginUsername } from './username-generator';

describe('login username generator', () => {
  it('creates a prefixed identifier with six unambiguous characters', () => {
    const username = generateLoginUsername();
    expect(username).toMatch(/^NZ-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
  });

  it('normalizes case and surrounding whitespace', () => {
    expect(normalizeLoginUsername('  nz-ab2345  ')).toBe('NZ-AB2345');
  });

  it('produces different identifiers across a representative sample', () => {
    const usernames = new Set(Array.from({ length: 250 }, generateLoginUsername));
    expect(usernames.size).toBeGreaterThan(240);
  });
});
