import { describe, expect, it } from 'vitest';
import { assertPasswordPolicy, passwordPolicyViolation } from './password-policy';

describe('password policy', () => {
  it('accepts a long passphrase', () => {
    expect(passwordPolicyViolation('correct horse battery staple')).toBeNull();
  });

  it('rejects short, common and trivial passwords', () => {
    expect(passwordPolicyViolation('short')).not.toBeNull();
    expect(passwordPolicyViolation('Password123456')).not.toBeNull();
    expect(passwordPolicyViolation('aaaaaaaaaaaaaaaa')).not.toBeNull();
    expect(passwordPolicyViolation('x'.repeat(2000))).not.toBeNull();
    expect(passwordPolicyViolation(12345)).not.toBeNull();
  });

  it('rejects passwords that contain the account e-mail name', () => {
    expect(passwordPolicyViolation('my-karim.sabeti-pass', { email: 'karim.sabeti@example.com' })).not.toBeNull();
    expect(passwordPolicyViolation('a-new-strong-password', { email: 'karim.sabeti@example.com' })).toBeNull();
  });

  it('throws a bad-request error through assertPasswordPolicy', () => {
    expect(() => assertPasswordPolicy('short')).toThrow();
  });
});
