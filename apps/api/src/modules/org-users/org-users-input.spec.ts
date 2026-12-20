import { describe, expect, it } from 'vitest';
import { parseCreateOrgUser, parseUpdateOrgUser } from './org-users-input';

describe('org user input', () => {
  it('accepts only organization roles and normalizes the e-mail', () => {
    const ok = parseCreateOrgUser({ fullName: ' علی  رضایی ', email: ' Ali@Example.COM ', roleCode: 'viewer' });
    expect(ok.email).toBe('ali@example.com');
    expect(ok.fullName).toBe('علی رضایی');
    expect(() => parseCreateOrgUser({ fullName: 'x', email: 'a@b.co', roleCode: 'nejat_admin' })).toThrow();
    expect(() => parseCreateOrgUser({ fullName: 'x', email: 'a@b.co', roleCode: 'lead_assessor' })).toThrow();
  });
  it('requires a change on update', () => {
    expect(() => parseUpdateOrgUser({})).toThrow();
    expect(parseUpdateOrgUser({ isActive: false })).toEqual({ isActive: false });
  });
});
