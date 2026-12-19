import { BadRequestException } from '@nestjs/common';

const MIN_BYTES = 12;
const MAX_BYTES = 1_024;

// A short deny-list of the most common passwords that satisfy the length rule.
const COMMON = new Set([
  'password1234', 'password12345', 'password123456', '123456789012', '1234567890123',
  'qwertyuiop12', 'qwertyuiop123', 'qwerty123456', 'iloveyou1234', 'administrator',
  'welcome12345', 'letmein12345', 'changeme1234', 'changemenow1', 'abcdefghijkl',
  'abc123abc123', 'passw0rd1234', 'p@ssw0rd1234', '111111111111', '000000000000',
  'taali1234567', 'nejat1234567', 'nejat@123456', 'taali@123456', '123456789abc',
]);

export interface PasswordPolicyContext {
  email?: string | null;
}

/** Returns a Persian reason when the password is unacceptable, otherwise null. */
export function passwordPolicyViolation(
  password: unknown,
  context: PasswordPolicyContext = {},
): string | null {
  if (typeof password !== 'string') return 'گذرواژه نامعتبر است.';
  const bytes = Buffer.byteLength(password, 'utf8');
  if (bytes < MIN_BYTES) return 'گذرواژه باید حداقل ۱۲ نویسه داشته باشد.';
  if (bytes > MAX_BYTES) return 'گذرواژه بیش از حد طولانی است.';
  const lower = password.toLowerCase();
  if (new Set(lower).size < 4) return 'گذرواژه بیش از حد ساده است.';
  if (COMMON.has(lower)) return 'این گذرواژه بسیار رایج است؛ گذرواژه دیگری انتخاب کنید.';
  if (/^(?:0123456789|1234567890|abcdefghij|qwertyuiop|asdfghjkl)/.test(lower) && new Set(lower).size < 8) {
    return 'گذرواژه نباید یک الگوی ساده صفحه‌کلید یا عددی باشد.';
  }
  const email = context.email?.trim().toLowerCase();
  if (email) {
    const local = email.split('@')[0] ?? '';
    if (lower === email || (local.length >= 4 && lower.includes(local))) {
      return 'گذرواژه نباید شامل ایمیل یا نام کاربری شما باشد.';
    }
  }
  return null;
}

export function assertPasswordPolicy(password: unknown, context: PasswordPolicyContext = {}): void {
  const violation = passwordPolicyViolation(password, context);
  if (violation) throw new BadRequestException(violation);
}
