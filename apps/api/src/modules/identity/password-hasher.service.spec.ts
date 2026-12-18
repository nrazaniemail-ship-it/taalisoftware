import { describe, expect, it } from 'vitest';
import {
  ARGON2ID_PARAMETERS,
  PasswordHasherService,
} from './password-hasher.service';

describe('PasswordHasherService', () => {
  const service = new PasswordHasherService();

  it('creates a valid Argon2id encoded hash', async () => {
    const hash = await service.hashPassword('SecurePassword123!');

    expect(hash).toMatch(/^\$argon2id\$v=19\$/);
  });

  it('verifies the correct password', async () => {
    const password = 'SecurePassword123!';
    const hash = await service.hashPassword(password);

    await expect(
      service.verifyPassword(password, hash),
    ).resolves.toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await service.hashPassword('SecurePassword123!');

    await expect(
      service.verifyPassword('WrongPassword123!', hash),
    ).resolves.toBe(false);
  });

  it('generates different hashes for the same password', async () => {
    const password = 'SecurePassword123!';

    const firstHash = await service.hashPassword(password);
    const secondHash = await service.hashPassword(password);

    expect(firstHash).not.toBe(secondHash);
    await expect(
      service.verifyPassword(password, firstHash),
    ).resolves.toBe(true);
    await expect(
      service.verifyPassword(password, secondHash),
    ).resolves.toBe(true);
  });

  it('rejects malformed or non-Argon2id hashes', async () => {
    await expect(
      service.verifyPassword('SecurePassword123!', 'invalid-hash'),
    ).resolves.toBe(false);

    await expect(
      service.verifyPassword('SecurePassword123!', '$2b$invalid'),
    ).resolves.toBe(false);
  });

  it('rejects passwords shorter than 12 UTF-8 bytes', async () => {
    await expect(
      service.hashPassword('Short123!'),
    ).rejects.toThrow('at least 12 UTF-8 bytes');
  });

  it('rejects passwords longer than 1024 UTF-8 bytes', async () => {
    const password = 'a'.repeat(1025);

    await expect(
      service.hashPassword(password),
    ).rejects.toThrow('maximum allowed length');
  });

  it('rejects oversized passwords during verification', async () => {
    await expect(
      service.verifyPassword(
        'a'.repeat(1025),
        '$argon2id$invalid',
      ),
    ).resolves.toBe(false);
  });

  it('uses the approved Argon2id parameters', () => {
    expect(ARGON2ID_PARAMETERS).toEqual({
      memorySize: 19_456,
      iterations: 2,
      parallelism: 1,
      hashLength: 32,
    });
  });
});
