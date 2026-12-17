import { timingSafeEqual } from 'node:crypto';

export function isStrongBootstrapSecret(value: string | undefined): value is string {
  return typeof value === 'string' && Buffer.byteLength(value, 'utf8') >= 32;
}

export function matchesBootstrapSecret(expected: string | undefined, supplied: string | undefined): boolean {
  if (!isStrongBootstrapSecret(expected) || typeof supplied !== 'string') return false;
  const expectedBytes = Buffer.from(expected, 'utf8');
  const suppliedBytes = Buffer.from(supplied, 'utf8');
  if (expectedBytes.length !== suppliedBytes.length) return false;
  return timingSafeEqual(expectedBytes, suppliedBytes);
}
