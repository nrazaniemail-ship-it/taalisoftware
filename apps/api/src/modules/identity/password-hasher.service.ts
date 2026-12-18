import { randomBytes } from 'node:crypto';
import { argon2id, argon2Verify } from 'hash-wasm';

export const ARGON2ID_PARAMETERS = Object.freeze({
  memorySize: 19_456,
  iterations: 2,
  parallelism: 1,
  hashLength: 32,
});

const SALT_LENGTH = 16;
const MIN_PASSWORD_BYTES = 12;
const MAX_PASSWORD_BYTES = 1_024;

const ARGON2ID_HASH_PATTERN =
  /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/;

export class PasswordHasherService {
  async hashPassword(password: string): Promise<string> {
    this.assertPassword(password);

    const salt = randomBytes(SALT_LENGTH);

    const encodedHash = await argon2id({
      password,
      salt,
      memorySize: ARGON2ID_PARAMETERS.memorySize,
      iterations: ARGON2ID_PARAMETERS.iterations,
      parallelism: ARGON2ID_PARAMETERS.parallelism,
      hashLength: ARGON2ID_PARAMETERS.hashLength,
      outputType: 'encoded',
    });

    if (
      typeof encodedHash !== 'string' ||
      !ARGON2ID_HASH_PATTERN.test(encodedHash)
    ) {
      throw new Error('Argon2id returned an invalid encoded hash');
    }

    return encodedHash;
  }

  async verifyPassword(
    password: string,
    encodedHash: string,
  ): Promise<boolean> {
    if (
      typeof password !== 'string' ||
      typeof encodedHash !== 'string' ||
      !ARGON2ID_HASH_PATTERN.test(encodedHash) ||
      Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES
    ) {
      return false;
    }

    return await argon2Verify({
      password,
      hash: encodedHash,
    });
  }

  private assertPassword(password: string): void {
    if (typeof password !== 'string') {
      throw new TypeError('Password must be a string');
    }

    const length = Buffer.byteLength(password, 'utf8');

    if (length < MIN_PASSWORD_BYTES) {
      throw new Error('Password must contain at least 12 UTF-8 bytes');
    }

    if (length > MAX_PASSWORD_BYTES) {
      throw new Error('Password exceeds maximum allowed length');
    }
  }
}
