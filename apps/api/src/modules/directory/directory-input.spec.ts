import { describe, expect, it } from 'vitest';
import {
  normalizeEmail, parseCreateDirectoryInput, parseRoleChange, parseUpdateDirectoryInput,
} from './directory-input';

describe('directory input', () => {
  it('normalizes e-mail and trims names', () => {
    const parsed = parseCreateDirectoryInput({
      fullName: '  کریم   ثابتی ',
      email: ' Karim.Sabeti@Example.COM ',
      directoryType: 'assessor',
      specialties: ['رهبری', 'رهبری', 'نتایج'],
      experienceYears: '7',
    });
    expect(parsed.email).toBe('karim.sabeti@example.com');
    expect(parsed.fullName).toBe('کریم ثابتی');
    expect(parsed.specialties).toEqual(['رهبری', 'نتایج']);
    expect(parsed.experienceYears).toBe(7);
  });

  it('rejects invalid e-mail, type and injected control characters', () => {
    expect(() => normalizeEmail('not-an-email')).toThrow();
    expect(() => normalizeEmail('a@b.co\r\nBcc: x@y.co')).toThrow();
    expect(() => parseCreateDirectoryInput({ fullName: 'x', email: 'a@b.co', directoryType: 'admin' })).toThrow();
    expect(() => parseCreateDirectoryInput({ fullName: 'a\u0000b', email: 'a@b.co', directoryType: 'assessor' })).toThrow();
    expect(() => parseCreateDirectoryInput({ email: 'a@b.co', directoryType: 'assessor' })).toThrow();
  });

  it('requires at least one field on update and validates enumerations', () => {
    expect(() => parseUpdateDirectoryInput({})).toThrow();
    expect(() => parseUpdateDirectoryInput({ qualificationStatus: 'god' })).toThrow();
    expect(parseUpdateDirectoryInput({ isActive: false })).toEqual({ isActive: false });
  });

  it('only allows the whitelisted center roles', () => {
    expect(parseRoleChange({ roleCode: 'assessor', action: 'grant' })).toEqual({ roleCode: 'assessor', action: 'grant' });
    expect(() => parseRoleChange({ roleCode: 'nejat_admin', action: 'grant' })).toThrow();
    expect(() => parseRoleChange({ roleCode: 'assessor', action: 'delete' })).toThrow();
  });
});
