import { randomInt } from 'node:crypto';

const USERNAME_PREFIX = 'NZ';
const USERNAME_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const USERNAME_LENGTH = 6;

/**
 * Creates a non-secret, human-readable login identifier.
 * Passwords and invitation tokens must use separate cryptographic generators.
 */
export function generateLoginUsername(): string {
  let suffix = '';
  for (let index = 0; index < USERNAME_LENGTH; index += 1) {
    suffix += USERNAME_ALPHABET[randomInt(USERNAME_ALPHABET.length)];
  }
  return `${USERNAME_PREFIX}-${suffix}`;
}

export function normalizeLoginUsername(username: string): string {
  return username.trim().toUpperCase();
}
