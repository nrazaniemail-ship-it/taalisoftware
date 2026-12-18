import { createHash, randomBytes } from 'node:crypto';

/**
 * Generates a cryptographically secure opaque session token.
 * The raw token must only be returned to the client once.
 */
export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Returns the SHA-256 digest stored in auth_sessions.token_hash.
 * Never persist or log the raw token.
 */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
