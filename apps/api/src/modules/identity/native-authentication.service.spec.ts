import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { NativeAuthenticationService } from './native-authentication.service';
import { NativeSessionResult, NativeSessionService } from './native-session.service';
import { MfaService } from './mfa.service';
import { PasswordHasherService } from './password-hasher.service';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const SESSION_ID = '22222222-2222-4222-8222-222222222222';
const EXPIRES_AT = new Date('2030-01-02T03:04:05.000Z');

function sessionResult(
  sessionType: 'standard' | 'password_change' = 'standard',
): NativeSessionResult {
  return {
    sessionId: SESSION_ID,
    familyId: '33333333-3333-4333-8333-333333333333',
    token: 'A'.repeat(43),
    sessionType,
    expiresAt: EXPIRES_AT,
  };
}

function createHarness(databaseRows: unknown[] = []) {
  const queue = [...databaseRows];
  const limit = vi.fn().mockImplementation(async () => {
    const row = queue.shift();
    return row === undefined ? [] : [row];
  });
  const query: {
    from: ReturnType<typeof vi.fn>;
    innerJoin: ReturnType<typeof vi.fn>;
    where: ReturnType<typeof vi.fn>;
    limit: typeof limit;
  } = {
    from: vi.fn(),
    innerJoin: vi.fn(),
    where: vi.fn(),
    limit,
  };
  query.from.mockReturnValue(query);
  query.innerJoin.mockReturnValue(query);
  query.where.mockReturnValue(query);
  const select = vi.fn().mockReturnValue(query);

  const db = { select };
  const sessions = {
    createSession: vi.fn().mockResolvedValue(sessionResult()),
    validateSession: vi.fn().mockResolvedValue({
      sessionId: SESSION_ID,
      userId: USER_ID,
      familyId: '33333333-3333-4333-8333-333333333333',
      sessionType: 'password_change',
      expiresAt: EXPIRES_AT,
    }),
    completePasswordChange: vi.fn().mockResolvedValue(sessionResult()),
    revokeSession: vi.fn().mockResolvedValue(undefined),
    rotateSession: vi.fn().mockResolvedValue(sessionResult()),
  };
  const passwords = {
    verifyPassword: vi.fn().mockResolvedValue(true),
    hashPassword: vi.fn().mockResolvedValue('$argon2id$new-password-hash'),
  };

  return {
    service: new NativeAuthenticationService(
      db as never,
      sessions as unknown as NativeSessionService,
      passwords as unknown as PasswordHasherService,
      { isEnabled: vi.fn().mockResolvedValue(false) } as unknown as MfaService,
    ),
    mocks: { select, from: query.from, innerJoin: query.innerJoin, where: query.where, limit, sessions, passwords },
  };
}

describe('NativeAuthenticationService.login', () => {
  it('creates a standard session after verifying an active account password', async () => {
    const { service, mocks } = createHarness([{
      userId: USER_ID,
      passwordHash: '$argon2id$stored-hash',
      mustChangePassword: false,
      temporaryPasswordValid: false,
    }]);

    await expect(service.login(' User@Example.com ', 'correct-password', 'test-agent'))
      .resolves.toEqual({
        token: 'A'.repeat(43),
        tokenType: 'Bearer',
        sessionType: 'standard',
        mustChangePassword: false,
        expiresAt: EXPIRES_AT,
      });

    expect(mocks.passwords.verifyPassword).toHaveBeenCalledWith(
      'correct-password',
      '$argon2id$stored-hash',
    );
    expect(mocks.sessions.createSession).toHaveBeenCalledWith(
      USER_ID,
      'standard',
      'test-agent',
    );
  });

  it('creates a short-lived password-change session for a valid temporary credential', async () => {
    const { service, mocks } = createHarness([{
      userId: USER_ID,
      passwordHash: '$argon2id$temporary-hash',
      mustChangePassword: true,
      temporaryPasswordValid: true,
    }]);
    mocks.sessions.createSession.mockResolvedValue(sessionResult('password_change'));

    await expect(service.login('user@example.com', 'temporary-password'))
      .resolves.toMatchObject({
        sessionType: 'password_change',
        mustChangePassword: true,
      });

    expect(mocks.sessions.createSession).toHaveBeenCalledWith(
      USER_ID,
      'password_change',
      undefined,
    );
  });

  it('uses the dummy Argon2id hash for an unknown account and rejects generically', async () => {
    const { service, mocks } = createHarness([]);

    await expect(
      service.login('unknown@example.com', 'some-password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.passwords.verifyPassword).toHaveBeenCalledOnce();
    expect(mocks.passwords.verifyPassword.mock.calls[0][1]).toMatch(/^\$argon2id\$/);
    expect(mocks.sessions.createSession).not.toHaveBeenCalled();
  });

  it('rejects an incorrect password without creating a session', async () => {
    const { service, mocks } = createHarness([{
      userId: USER_ID,
      passwordHash: '$argon2id$stored-hash',
      mustChangePassword: false,
      temporaryPasswordValid: false,
    }]);
    mocks.passwords.verifyPassword.mockResolvedValue(false);

    await expect(
      service.login('user@example.com', 'incorrect-password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.sessions.createSession).not.toHaveBeenCalled();
  });

  it('rejects an expired temporary password after verifying its hash', async () => {
    const { service, mocks } = createHarness([{
      userId: USER_ID,
      passwordHash: '$argon2id$temporary-hash',
      mustChangePassword: true,
      temporaryPasswordValid: false,
    }]);

    await expect(
      service.login('user@example.com', 'temporary-password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.sessions.createSession).not.toHaveBeenCalled();
  });

  it.each([
    ['', 'password'],
    ['not-an-email', 'password'],
    ['user@example.com', ''],
    ['user@example.com', 'x'.repeat(1_025)],
  ])('rejects malformed login input (%s)', async (email, password) => {
    const { service, mocks } = createHarness([]);

    await expect(service.login(email, password)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.passwords.verifyPassword).not.toHaveBeenCalled();
  });
});

describe('NativeAuthenticationService.changePassword', () => {
  it('hashes the new password before delegating the atomic password/session transition', async () => {
    const { service, mocks } = createHarness([{
      passwordHash: '$argon2id$current-temporary-hash',
      mustChangePassword: true,
      temporaryPasswordValid: true,
    }]);
    mocks.sessions.completePasswordChange.mockResolvedValue(
      sessionResult('standard'),
    );

    await expect(
      service.changePassword('temporary-session-token', 'a-new-strong-password', 'test-agent'),
    ).resolves.toMatchObject({
      sessionType: 'standard',
      mustChangePassword: false,
    });

    expect(mocks.sessions.validateSession).toHaveBeenCalledWith(
      'temporary-session-token',
    );
    expect(mocks.passwords.hashPassword).toHaveBeenCalledWith(
      'a-new-strong-password',
    );
    expect(mocks.sessions.completePasswordChange).toHaveBeenCalledWith(
      SESSION_ID,
      USER_ID,
      '$argon2id$current-temporary-hash',
      '$argon2id$new-password-hash',
      'test-agent',
    );
  });

  it('rejects a standard session before reading credentials or hashing a password', async () => {
    const { service, mocks } = createHarness([]);
    mocks.sessions.validateSession.mockResolvedValue({
      sessionId: SESSION_ID,
      userId: USER_ID,
      familyId: '33333333-3333-4333-8333-333333333333',
      sessionType: 'standard',
      expiresAt: EXPIRES_AT,
    });

    await expect(
      service.changePassword('standard-session-token', 'a-new-strong-password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.passwords.hashPassword).not.toHaveBeenCalled();
    expect(mocks.sessions.completePasswordChange).not.toHaveBeenCalled();
  });

  it('rejects an expired or already-completed temporary credential', async () => {
    const { service, mocks } = createHarness([{
      passwordHash: '$argon2id$current-temporary-hash',
      mustChangePassword: false,
      temporaryPasswordValid: false,
    }]);

    await expect(
      service.changePassword('temporary-session-token', 'a-new-strong-password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.passwords.hashPassword).not.toHaveBeenCalled();
    expect(mocks.sessions.completePasswordChange).not.toHaveBeenCalled();
  });

  it('maps password-policy validation failures to a bad request', async () => {
    const { service, mocks } = createHarness([{
      passwordHash: '$argon2id$current-temporary-hash',
      mustChangePassword: true,
      temporaryPasswordValid: true,
    }]);
    mocks.passwords.hashPassword.mockRejectedValue(
      new Error('Password must contain at least 12 UTF-8 bytes'),
    );

    await expect(
      service.changePassword('temporary-session-token', 'short'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(mocks.sessions.completePasswordChange).not.toHaveBeenCalled();
  });
});

describe('NativeAuthenticationService session operations', () => {
  it('revokes the supplied session on logout', async () => {
    const { service, mocks } = createHarness();

    await expect(service.logout('session-token')).resolves.toEqual({
      signedOut: true,
    });

    expect(mocks.sessions.revokeSession).toHaveBeenCalledWith('session-token');
  });

  it('delegates standard-session rotation and returns the replacement token', async () => {
    const { service, mocks } = createHarness();

    await expect(service.rotate('session-token', 'test-agent')).resolves.toMatchObject({
      token: 'A'.repeat(43),
      sessionType: 'standard',
      mustChangePassword: false,
    });

    expect(mocks.sessions.rotateSession).toHaveBeenCalledWith(
      'session-token',
      'test-agent',
    );
  });

  it('rejects an empty rotation token without calling the session service', async () => {
    const { service, mocks } = createHarness();

    await expect(service.rotate('')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(mocks.sessions.rotateSession).not.toHaveBeenCalled();
  });
});
