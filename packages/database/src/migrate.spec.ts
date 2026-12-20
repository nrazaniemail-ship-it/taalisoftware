import { describe, expect, it } from 'vitest';
import { migrationBody, migrationChecksum, migrationVersion } from './migration-utils';

describe('migration helpers', () => {
  it('extracts ordered migration versions', () => {
    expect(migrationVersion('0001_foundation.sql')).toBe('0001_foundation');
  });

  it('rejects filenames that do not follow the migration convention', () => {
    expect(() => migrationVersion('init.sql')).toThrow('Invalid migration filename');
    expect(() => migrationVersion('0001-foundation.sql')).toThrow('Invalid migration filename');
  });

  it('removes the SQL-owned transaction wrapper for atomic runner execution', () => {
    expect(migrationBody('BEGIN;\nSELECT 1;\nCOMMIT;')).toBe('SELECT 1;');
    expect(migrationBody('-- note\n\nBEGIN;\nSELECT 1;\nCOMMIT;')).toBe('SELECT 1;');
    expect(() => migrationBody('SELECT 1;')).toThrow('explicit BEGIN');
  });

  it('generates stable SHA-256 checksums and detects content changes', () => {
    expect(migrationChecksum('SELECT 1;')).toBe(migrationChecksum('SELECT 1;'));
    expect(migrationChecksum('SELECT 1;')).not.toBe(migrationChecksum('SELECT 2;'));
  });
});
