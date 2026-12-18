import { UnauthorizedException } from '@nestjs/common';
import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it, vi } from 'vitest';

import { NativeSessionService } from './native-session.service';
import { hashSessionToken } from './native-session-token';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const SESSION_ID = '22222222-2222-4222-8222-222222222222';
const FAMILY_ID = '33333333-3333-4333-8333-333333333333';
const REPLACEMENT_ID = '44444444-4444-4444-8444-444444444444';

const dialect = new PgDialect();

function queryDetails(query: unknown): { sql: string; params: unknown[] } {
  return dialect.sqlToQuery(query as never);
}

function createService(executeResults: unknown[] = []) {
  const execute = vi.fn();

  for (const result of executeResults) {
    execute.mockResolvedValueOnce(result);
  }

  const txExecute = vi.fn();
  const transaction = vi.fn(async (callback: (tx: { execute: typeof txExecute }) => unknown) =>
    callback({ execute: txExecute }),
  );

  const db = { execute, transaction };

  return {
    service: new NativeSessionService(db as never),
    mocks: { execute, transaction, txExecute },
  };
}

function rows<T>(...items: T[]) {
  return { rows: items };
}

describe('NativeSessionService.createSession', () => {
  it('creates a standard session and returns the expiry supplied by PostgreSQL', async () => {
    const databaseExpiry = new Date('2030-01-02T03:04:05.000Z');
    const { service, mocks } = createService([
      rows({ id: SESSION_ID, expires_at: databaseExpiry }),
    ]);

    const result = await service.createSession(USER_ID);

    expect(result).toMatchObject({
      sessionId: SESSION_ID,
      familyId: expect.any(String),
      sessionType: 'standard',
      expiresAt: databaseExpiry,
    });
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(mocks.execute).toHaveBeenCalledTimes(1);

    const query = queryDetails(mocks.execute.mock.calls[0][0]);
    expect(query.sql).toContain("now()");
    expect(query.sql).toContain("interval '1 millisecond'");
    expect(query.sql).toContain('RETURNING id, expires_at');
    expect(query.params).toContain(hashSessionToken(result.token));
    expect(query.params).not.toContain(result.token);
    expect(query.params).toContain(12 * 60 * 60 * 1000);
    expect(query.params.some((value) => value instanceof Date)).toBe(false);
  });

  it('creates a password-change session using the shorter database TTL', async () => {
    const databaseExpiry = new Date('2030-01-02T03:14:05.000Z');
    const { service, mocks } = createService([
      rows({ id: SESSION_ID, expires_at: databaseExpiry }),
    ]);

    const result = await service.createSession(
      USER_ID,
      'password_change',
      'test-agent',
    );

    expect(result.sessionType).toBe('password_change');
    expect(result.expiresAt).toBe(databaseExpiry);

    const query = queryDetails(mocks.execute.mock.calls[0][0]);
    expect(query.params).toContain('password_change');
    expect(query.params).toContain('test-agent');
  });

  it('rejects creation when the user is not active or does not exist', async () => {
    const { service } = createService([rows()]);

    await expect(service.createSession(USER_ID)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('limits the stored user-agent value to 500 characters', async () => {
    const { service, mocks } = createService([
      rows({ id: SESSION_ID, expires_at: new Date() }),
    ]);
    const userAgent = 'a'.repeat(700);

    await service.createSession(USER_ID, 'standard', userAgent);

    const query = queryDetails(mocks.execute.mock.calls[0][0]);
    expect(query.params).toContain('a'.repeat(500));
    expect(query.params).not.toContain(userAgent);
  });
});

describe('NativeSessionService.validateSession', () => {
  it('returns the active session and updates last_used_at under a row lock', async () => {
    const expiresAt = new Date('2030-01-02T03:04:05.000Z');
    const { service, mocks } = createService();
    mocks.txExecute
      .mockResolvedValueOnce(rows({
        id: SESSION_ID,
        user_id: USER_ID,
        family_id: FAMILY_ID,
        session_type: 'standard',
        expires_at: expiresAt,
        is_unexpired: true,
        revoked_at: null,
        replaced_by_session_id: null,
        status: 'active',
      }))
      .mockResolvedValueOnce(rows({ id: SESSION_ID }));

    const result = await service.validateSession('valid-session-token');

    expect(result).toEqual({
      sessionId: SESSION_ID,
      userId: USER_ID,
      familyId: FAMILY_ID,
      sessionType: 'standard',
      expiresAt,
    });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.txExecute).toHaveBeenCalledTimes(2);

    const selectQuery = queryDetails(mocks.txExecute.mock.calls[0][0]);
    expect(selectQuery.sql).toContain('FOR UPDATE OF s');
    expect(selectQuery.sql).toContain('replaced_by_session_id');
    expect(selectQuery.params).toContain(hashSessionToken('valid-session-token'));

    const touchQuery = queryDetails(mocks.txExecute.mock.calls[1][0]);
    expect(touchQuery.sql).toContain('SET last_used_at = now()');
    expect(touchQuery.params).toContain(SESSION_ID);
  });

  it('revokes the entire active family when a rotated token is replayed through validation', async () => {
    const { service, mocks } = createService();
    mocks.txExecute
      .mockResolvedValueOnce(rows({
        id: SESSION_ID,
        user_id: USER_ID,
        family_id: FAMILY_ID,
        session_type: 'standard',
        expires_at: new Date('2030-01-02T03:04:05.000Z'),
        is_unexpired: false,
        revoked_at: new Date('2030-01-01T00:00:00.000Z'),
        replaced_by_session_id: REPLACEMENT_ID,
        status: 'active',
      }))
      .mockResolvedValueOnce(rows());

    await expect(
      service.validateSession('replayed-session-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.txExecute).toHaveBeenCalledTimes(2);
    const revokeQuery = queryDetails(mocks.txExecute.mock.calls[1][0]);
    expect(revokeQuery.sql).toContain('WHERE family_id =');
    expect(revokeQuery.sql).toContain('revoked_at IS NULL');
    expect(revokeQuery.params).toContain(FAMILY_ID);
  });

  it('rejects a revoked session that was not rotated without revoking its family', async () => {
    const { service, mocks } = createService();
    mocks.txExecute.mockResolvedValueOnce(rows({
      id: SESSION_ID,
      user_id: USER_ID,
      family_id: FAMILY_ID,
      session_type: 'standard',
      expires_at: new Date('2030-01-02T03:04:05.000Z'),
      is_unexpired: true,
      revoked_at: new Date('2030-01-01T00:00:00.000Z'),
      replaced_by_session_id: null,
      status: 'active',
    }));

    await expect(
      service.validateSession('logged-out-session-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.txExecute).toHaveBeenCalledTimes(1);
  });

  it('rejects an unknown, expired, or inactive-user session', async () => {
    const { service, mocks } = createService();
    mocks.txExecute.mockResolvedValueOnce(rows());

    await expect(
      service.validateSession('not-a-valid-session'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(mocks.txExecute).toHaveBeenCalledTimes(1);
  });

  it('rejects an empty or oversized token without opening a transaction', async () => {
    const { service, mocks } = createService();

    await expect(service.validateSession('')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      service.validateSession('x'.repeat(257)),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});

describe('NativeSessionService.touchSession', () => {
  it('returns true and updates last_used_at for an active session', async () => {
    const { service, mocks } = createService([rows({ id: SESSION_ID })]);

    await expect(service.touchSession('valid-token')).resolves.toBe(true);

    const query = queryDetails(mocks.execute.mock.calls[0][0]);
    expect(query.sql).toContain('SET last_used_at = now()');
    expect(query.sql).toContain('s.expires_at > now()');
  });

  it('returns false when the session is not valid', async () => {
    const { service } = createService([rows()]);

    await expect(service.touchSession('unknown-token')).resolves.toBe(false);
  });

  it('does not query the database for an empty or oversized token', async () => {
    const { service, mocks } = createService();

    await expect(service.touchSession('')).resolves.toBe(false);
    await expect(service.touchSession('x'.repeat(257))).resolves.toBe(false);

    expect(mocks.execute).not.toHaveBeenCalled();
  });
});

describe('NativeSessionService.rotateSession', () => {
  it('creates a replacement, preserves the family, and returns database expiry', async () => {
    const databaseExpiry = new Date('2030-01-02T03:04:05.000Z');
    const { service, mocks } = createService();
    mocks.txExecute
      .mockResolvedValueOnce(rows({
        id: SESSION_ID,
        user_id: USER_ID,
        family_id: FAMILY_ID,
        session_type: 'standard',
        expires_at: new Date('2030-01-01T00:00:00.000Z'),
        is_unexpired: true,
        revoked_at: null,
        replaced_by_session_id: null,
        status: 'active',
      }))
      .mockResolvedValueOnce(rows({
        id: REPLACEMENT_ID,
        expires_at: databaseExpiry,
      }))
      .mockResolvedValueOnce(rows({ id: SESSION_ID }));

    const result = await service.rotateSession('old-session-token', 'agent');

    expect(result).toMatchObject({
      sessionId: REPLACEMENT_ID,
      familyId: FAMILY_ID,
      sessionType: 'standard',
      expiresAt: databaseExpiry,
    });
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.txExecute).toHaveBeenCalledTimes(3);

    const selectQuery = queryDetails(mocks.txExecute.mock.calls[0][0]);
    expect(selectQuery.sql).toContain('(s.expires_at > now()) AS is_unexpired');
    expect(selectQuery.sql).toContain('FOR UPDATE OF s');

    const insertQuery = queryDetails(mocks.txExecute.mock.calls[1][0]);
    expect(insertQuery.sql).toContain("now()");
    expect(insertQuery.sql).toContain("interval '1 millisecond'");
    expect(insertQuery.sql).toContain('RETURNING id, expires_at');
    expect(insertQuery.params).toContain(FAMILY_ID);
    expect(insertQuery.params).toContain(hashSessionToken(result.token));
    expect(insertQuery.params).not.toContain(result.token);

    const updateQuery = queryDetails(mocks.txExecute.mock.calls[2][0]);
    expect(updateQuery.sql).toContain('replaced_by_session_id');
    expect(updateQuery.sql).toContain('revoked_at = now()');
  });

  it('does not rotate or extend a password-change session', async () => {
    const { service, mocks } = createService();
    mocks.txExecute.mockResolvedValueOnce(rows({
      id: SESSION_ID,
      user_id: USER_ID,
      family_id: FAMILY_ID,
      session_type: 'password_change',
      expires_at: new Date('2030-01-01T00:00:00.000Z'),
      is_unexpired: true,
      revoked_at: null,
      replaced_by_session_id: null,
      status: 'active',
    }));

    await expect(
      service.rotateSession('temporary-session-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.txExecute).toHaveBeenCalledTimes(1);
    const selectQuery = queryDetails(mocks.txExecute.mock.calls[0][0]);
    expect(selectQuery.sql).toContain('FOR UPDATE OF s');
    expect(selectQuery.params).toContain(hashSessionToken('temporary-session-token'));
  });

  it('rejects a missing session', async () => {
    const { service, mocks } = createService();
    mocks.txExecute.mockResolvedValueOnce(rows());

    await expect(
      service.rotateSession('unknown-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(mocks.txExecute).toHaveBeenCalledTimes(1);
  });

  it('rejects an expired, revoked, or inactive-user session', async () => {
    const { service, mocks } = createService();
    mocks.txExecute.mockResolvedValueOnce(rows({
      id: SESSION_ID,
      user_id: USER_ID,
      family_id: FAMILY_ID,
      session_type: 'standard',
      expires_at: new Date('2020-01-01T00:00:00.000Z'),
      is_unexpired: false,
      revoked_at: null,
      replaced_by_session_id: null,
      status: 'active',
    }));

    await expect(
      service.rotateSession('expired-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(mocks.txExecute).toHaveBeenCalledTimes(1);
  });

  it('revokes the active family when a rotated token is reused', async () => {
    const { service, mocks } = createService();
    mocks.txExecute
      .mockResolvedValueOnce(rows({
        id: SESSION_ID,
        user_id: USER_ID,
        family_id: FAMILY_ID,
        session_type: 'standard',
        expires_at: new Date('2030-01-01T00:00:00.000Z'),
        is_unexpired: true,
        revoked_at: new Date('2030-01-01T00:00:00.000Z'),
        replaced_by_session_id: REPLACEMENT_ID,
        status: 'active',
      }))
      .mockResolvedValueOnce(rows());

    await expect(
      service.rotateSession('replayed-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.txExecute).toHaveBeenCalledTimes(2);
    const revokeQuery = queryDetails(mocks.txExecute.mock.calls[1][0]);
    expect(revokeQuery.sql).toContain('WHERE family_id =');
    expect(revokeQuery.sql).toContain('revoked_at IS NULL');
    expect(revokeQuery.params).toContain(FAMILY_ID);
  });

  it('rejects an empty or oversized token without opening a transaction', async () => {
    const { service, mocks } = createService();

    await expect(service.rotateSession('')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      service.rotateSession('x'.repeat(257)),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});

describe('NativeSessionService.completePasswordChange', () => {
  const OLD_PASSWORD_HASH = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQxMjM0NTY3OA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  const NEW_PASSWORD_HASH = '$argon2id$v=19$m=19456,t=2,p=1$bmV3c2FsdDEyMzQ1Njc4$BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB';

  function validPasswordChangeSession() {
    return {
      id: SESSION_ID,
      user_id: USER_ID,
      session_type: 'password_change',
      revoked_at: null,
      is_unexpired: true,
      status: 'active',
      must_change_password: true,
      temporary_password_valid: true,
      credential_unchanged: true,
    };
  }

  it('atomically changes the credential, revokes temporary sessions, and creates a new standard family', async () => {
    const databaseExpiry = new Date('2030-01-02T03:04:05.000Z');
    const { service, mocks } = createService();
    mocks.txExecute
      .mockResolvedValueOnce(rows(validPasswordChangeSession()))
      .mockResolvedValueOnce(rows({ user_id: USER_ID }))
      .mockResolvedValueOnce(rows())
      .mockResolvedValueOnce(rows({ id: REPLACEMENT_ID, expires_at: databaseExpiry }));

    const result = await service.completePasswordChange(
      SESSION_ID,
      USER_ID,
      OLD_PASSWORD_HASH,
      NEW_PASSWORD_HASH,
      'test-agent',
    );

    expect(result).toMatchObject({
      sessionId: REPLACEMENT_ID,
      sessionType: 'standard',
      expiresAt: databaseExpiry,
    });
    expect(result.familyId).not.toBe(FAMILY_ID);
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.txExecute).toHaveBeenCalledTimes(4);

    const lockQuery = queryDetails(mocks.txExecute.mock.calls[0][0]);
    expect(lockQuery.sql).toContain('FOR UPDATE OF s, c, u');
    expect(lockQuery.sql).toContain('temporary_password_expires_at > now()');
    expect(lockQuery.params).toContain(SESSION_ID);
    expect(lockQuery.params).toContain(USER_ID);
    expect(lockQuery.params).toContain(OLD_PASSWORD_HASH);

    const credentialQuery = queryDetails(mocks.txExecute.mock.calls[1][0]);
    expect(credentialQuery.sql).toContain('must_change_password = false');
    expect(credentialQuery.sql).toContain('temporary_password_expires_at = NULL');
    expect(credentialQuery.sql).toContain('password_changed_at = now()');
    expect(credentialQuery.params).toContain(NEW_PASSWORD_HASH);
    expect(credentialQuery.params).toContain(OLD_PASSWORD_HASH);

    const revokeQuery = queryDetails(mocks.txExecute.mock.calls[2][0]);
    expect(revokeQuery.sql).toContain("session_type = 'password_change'");
    expect(revokeQuery.sql).toContain('revoked_at IS NULL');

    const insertQuery = queryDetails(mocks.txExecute.mock.calls[3][0]);
    expect(insertQuery.sql).toContain("'standard'");
    expect(insertQuery.sql).toContain("interval '1 millisecond'");
    expect(insertQuery.params).toContain(result.familyId);
    expect(insertQuery.params).toContain(hashSessionToken(result.token));
    expect(insertQuery.params).not.toContain(result.token);
    expect(insertQuery.params).toContain(12 * 60 * 60 * 1000);
    expect(insertQuery.params).toContain('test-agent');
  });

  it.each([
    ['missing session', undefined],
    ['standard session', { ...validPasswordChangeSession(), session_type: 'standard' }],
    ['revoked session', { ...validPasswordChangeSession(), revoked_at: new Date() }],
    ['expired session', { ...validPasswordChangeSession(), is_unexpired: false }],
    ['inactive account', { ...validPasswordChangeSession(), status: 'disabled' }],
    ['already changed credential', { ...validPasswordChangeSession(), must_change_password: false }],
    ['expired temporary credential', { ...validPasswordChangeSession(), temporary_password_valid: false }],
    ['credential changed after verification', { ...validPasswordChangeSession(), credential_unchanged: false }],
  ])('rejects a %s without changing credentials or sessions', async (_label, session) => {
    const { service, mocks } = createService();
    mocks.txExecute.mockResolvedValueOnce(rows(...(session ? [session] : [])));

    await expect(
      service.completePasswordChange(
        SESSION_ID,
        USER_ID,
        OLD_PASSWORD_HASH,
        NEW_PASSWORD_HASH,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.txExecute).toHaveBeenCalledTimes(1);
  });

  it('aborts before revocation when the conditional credential update affects no row', async () => {
    const { service, mocks } = createService();
    mocks.txExecute
      .mockResolvedValueOnce(rows(validPasswordChangeSession()))
      .mockResolvedValueOnce(rows());

    await expect(
      service.completePasswordChange(
        SESSION_ID,
        USER_ID,
        OLD_PASSWORD_HASH,
        NEW_PASSWORD_HASH,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.txExecute).toHaveBeenCalledTimes(2);
  });

  it('throws when standard-session insertion fails so the transaction can roll back all preceding writes', async () => {
    const { service, mocks } = createService();
    mocks.txExecute
      .mockResolvedValueOnce(rows(validPasswordChangeSession()))
      .mockResolvedValueOnce(rows({ user_id: USER_ID }))
      .mockResolvedValueOnce(rows())
      .mockResolvedValueOnce(rows());

    await expect(
      service.completePasswordChange(
        SESSION_ID,
        USER_ID,
        OLD_PASSWORD_HASH,
        NEW_PASSWORD_HASH,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.txExecute).toHaveBeenCalledTimes(4);
  });
});

describe('NativeSessionService revocation', () => {
  it('revokes a single session by token hash', async () => {
    const { service, mocks } = createService([rows()]);

    await expect(service.revokeSession('session-to-revoke')).resolves.toBeUndefined();

    const query = queryDetails(mocks.execute.mock.calls[0][0]);
    expect(query.sql).toContain('UPDATE taali.auth_sessions');
    expect(query.sql).toContain('COALESCE(revoked_at, now())');
    expect(query.params).toContain(
      hashSessionToken('session-to-revoke'),
    );
    expect(query.params).not.toContain('session-to-revoke');
  });

  it('does nothing for an empty or oversized session token', async () => {
    const { service, mocks } = createService();

    await service.revokeSession('');
    await service.revokeSession('x'.repeat(257));

    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it('revokes all active sessions in a family', async () => {
    const { service, mocks } = createService([rows()]);

    await expect(service.revokeFamily(FAMILY_ID)).resolves.toBeUndefined();

    const query = queryDetails(mocks.execute.mock.calls[0][0]);
    expect(query.sql).toContain('WHERE family_id =');
    expect(query.sql).toContain('revoked_at IS NULL');
    expect(query.params).toContain(FAMILY_ID);
  });
});
