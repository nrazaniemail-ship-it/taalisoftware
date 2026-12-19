import { createHmac, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import {
  inspectDatabaseTarget,
  type DatabaseInstance,
} from '@taali/database';
import { hashSessionToken } from './native-session-token';


const enabled = process.env.NATIVE_AUTH_E2E === '1';
const integration = describe.skipIf(!enabled);
const EXPECTED_DATABASE = 'nejat_native_auth_e2e';
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const TEMPORARY_PASSWORD = 'Temporary-Password-2026!';
const NEW_PASSWORD = 'My-New-Strong-Password-2026!';

interface QueryRows<T> {
  rows: T[];
}

interface NativeAuthResponse {
  token: string;
  tokenType: 'Bearer';
  sessionType: 'standard' | 'password_change';
  mustChangePassword: boolean;
  expiresAt: string;
}

interface TestUser {
  id: string;
  email: string;
  password: string;
}

function hmacIdentifier(kind: 'email' | 'ip', value: string): string {
  const secret = process.env.NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET;
  if (!secret) throw new Error('E2E HMAC secret is missing');
  const normalized = kind === 'email' ? value.trim().toLowerCase() : value || 'unknown';
  return createHmac('sha256', secret).update(`${kind}:${normalized}`).digest('hex');
}

function uniqueIp(): string {
  return `198.51.100.${Math.floor(Math.random() * 250) + 1}`;
}

integration('Native Authentication HTTP E2E', () => {
  let harness: Awaited<
    ReturnType<
      typeof import('../../testing/native-auth-e2e-harness').createNativeAuthE2eHarness
    >
  > | undefined;
  const createdUsers: string[] = [];
  const throttleHashes = new Set<string>();

  function getDatabase(): DatabaseInstance {
    if (!harness) throw new Error('E2E harness is not initialized');
    return harness.database;
  }

  async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
    const result = await getDatabase().execute(query) as unknown as QueryRows<T>;
    return result.rows;
  }

  async function createUser(options: {
    credentialState?: 'temporary' | 'expired' | 'standard';
  } = {}): Promise<TestUser> {
    if (!harness) throw new Error('E2E harness is not initialized');
    const id = randomUUID();
    const email = `native-e2e-${id}@example.test`;
    const credentialState = options.credentialState ?? 'temporary';
    const mustChangePassword = credentialState !== 'standard';
    const passwordHash = await harness.passwords.hashPassword(TEMPORARY_PASSWORD);
    const expiry = credentialState === 'expired'
      ? sql`now() - interval '1 second'`
      : credentialState === 'temporary'
        ? sql`now() + interval '1 hour'`
        : sql`NULL`;

    await harness.database.execute(sql`
      INSERT INTO taali.users (id, username, email, full_name, status)
      VALUES (
        ${id}::uuid,
        ${email},
        ${email},
        ${`Native Auth E2E ${id}`},
        'active'
      )
    `);

    await harness.database.execute(sql`
      INSERT INTO taali.user_auth_credentials (
        user_id,
        password_hash,
        must_change_password,
        temporary_password_expires_at
      )
      VALUES (
        ${id}::uuid,
        ${passwordHash},
        ${mustChangePassword},
        ${expiry}
      )
    `);

    createdUsers.push(id);
    return { id, email, password: TEMPORARY_PASSWORD };
  }

  function rememberThrottle(email: string, ip: string): void {
    throttleHashes.add(hmacIdentifier('email', email));
    throttleHashes.add(hmacIdentifier('ip', ip));
  }

  async function login(email: string, password: string, ip: string) {
    rememberThrottle(email, ip);
    return harness!.fastify.inject({
      method: 'POST',
      url: '/api/v1/auth/native/login',
      remoteAddress: ip,
      headers: { 'user-agent': 'native-auth-e2e' },
      payload: { email, password },
    });
  }

  async function getSession(token: string) {
    const result = await rows<{
      id: string;
      token_hash: string;
      session_type: string;
      family_id: string;
      replaced_by_session_id: string | null;
      revoked_at: Date | string | null;
    }>(sql`
      SELECT id, token_hash, session_type, family_id, replaced_by_session_id, revoked_at
      FROM taali.auth_sessions
      WHERE token_hash = ${hashSessionToken(token)}
      LIMIT 1
    `);
    return result[0];
  }

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL;
    const hmacSecret = process.env.NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET;
    if (!connectionString) throw new Error('DATABASE_URL is required for Native Auth E2E');
    if (!hmacSecret || Buffer.byteLength(hmacSecret, 'utf8') < 32) {
      throw new Error('A temporary 32-byte HMAC secret is required for Native Auth E2E');
    }

    const target = new URL(connectionString);
    const hostname = target.hostname.toLowerCase();
    const databaseName = decodeURIComponent(target.pathname.replace(/^\/+/, ''));
    if (!LOOPBACK_HOSTS.has(hostname)) {
      throw new Error('Native Auth E2E only allows a loopback PostgreSQL host');
    }
    if (databaseName !== EXPECTED_DATABASE) {
      throw new Error(`Native Auth E2E requires database ${EXPECTED_DATABASE}`);
    }

    const { createNativeAuthE2eHarness } = await import(
      '../../testing/native-auth-e2e-harness'
    );
    harness = await createNativeAuthE2eHarness();
    const diagnostics = await inspectDatabaseTarget(harness.database);
    if (
      !diagnostics.databaseMatches ||
      diagnostics.configured.database !== EXPECTED_DATABASE ||
      diagnostics.connected.database !== EXPECTED_DATABASE
    ) {
      throw new Error('Connected PostgreSQL database does not match the isolated E2E database');
    }

    const schema = await rows<{ sessions: string | null; credentials: string | null }>(sql`
      SELECT
        to_regclass('taali.auth_sessions')::text AS sessions,
        to_regclass('taali.user_auth_credentials')::text AS credentials
    `);
    if (!schema[0]?.sessions || !schema[0]?.credentials) {
      throw new Error('Native Auth migrations have not been applied to the E2E database');
    }
  }, 30_000);

  afterAll(async () => {
    if (harness) {
      for (const userId of createdUsers) {
        await harness.database.execute(sql`
          DELETE FROM taali.auth_sessions WHERE user_id = ${userId}::uuid
        `);
        await harness.database.execute(sql`
          DELETE FROM taali.user_auth_credentials WHERE user_id = ${userId}::uuid
        `);
        await harness.database.execute(sql`
          DELETE FROM taali.users WHERE id = ${userId}::uuid
        `);
      }
      for (const identifierHash of throttleHashes) {
        await harness.database.execute(sql`
          DELETE FROM taali.auth_login_throttles
          WHERE identifier_hash = ${identifierHash}
        `);
      }
      await harness.app.close();
    }
  });

  it('completes temporary-password login, forced change, standard session, profile and logout over HTTP', async () => {
    const user = await createUser();
    const ip = uniqueIp();

    const firstLogin = await login(user.email, user.password, ip);
    expect(firstLogin.statusCode).toBe(201);
    const firstSession = firstLogin.json<{ data: NativeAuthResponse }>().data;
    expect(firstSession.sessionType).toBe('password_change');
    expect(firstSession.mustChangePassword).toBe(true);
    expect(firstSession.token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const secondLogin = await login(user.email, user.password, ip);
    expect(secondLogin.statusCode).toBe(201);
    const secondSession = secondLogin.json<{ data: NativeAuthResponse }>().data;
    expect(secondSession.sessionType).toBe('password_change');

    const storedTemporary = await getSession(firstSession.token);
    expect(storedTemporary?.token_hash).toBe(hashSessionToken(firstSession.token));
    expect(storedTemporary?.token_hash).not.toBe(firstSession.token);
    expect(storedTemporary?.session_type).toBe('password_change');

    const temporaryProfile = await harness!.fastify.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { authorization: `Bearer ${firstSession.token}` },
    });
    expect(temporaryProfile.statusCode).toBe(401);

    const temporaryRotation = await harness!.fastify.inject({
      method: 'POST',
      url: '/api/v1/auth/native/rotate',
      headers: { authorization: `Bearer ${firstSession.token}` },
    });
    expect(temporaryRotation.statusCode).toBe(401);

    const weakPassword = await harness!.fastify.inject({
      method: 'POST',
      url: '/api/v1/auth/native/change-password',
      headers: { authorization: `Bearer ${firstSession.token}` },
      payload: { newPassword: 'short' },
    });
    expect(weakPassword.statusCode).toBe(400);

    const changed = await harness!.fastify.inject({
      method: 'POST',
      url: '/api/v1/auth/native/change-password',
      headers: { authorization: `Bearer ${firstSession.token}` },
      payload: { newPassword: NEW_PASSWORD },
    });
    expect(changed.statusCode).toBe(201);
    const standardSession = changed.json<{ data: NativeAuthResponse }>().data;
    expect(standardSession.sessionType).toBe('standard');
    expect(standardSession.mustChangePassword).toBe(false);
    expect(standardSession.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(standardSession.token).not.toBe(firstSession.token);

    const credential = await rows<{
      password_hash: string;
      must_change_password: boolean;
      temporary_password_expires_at: Date | string | null;
    }>(sql`
      SELECT password_hash, must_change_password, temporary_password_expires_at
      FROM taali.user_auth_credentials
      WHERE user_id = ${user.id}::uuid
    `);
    expect(credential[0]?.must_change_password).toBe(false);
    expect(credential[0]?.temporary_password_expires_at).toBeNull();
    expect(credential[0]?.password_hash).not.toBe(NEW_PASSWORD);
    await expect(
      harness!.passwords.verifyPassword(NEW_PASSWORD, credential[0]!.password_hash),
    ).resolves.toBe(true);

    const revokedSecondSession = await getSession(secondSession.token);
    expect(revokedSecondSession?.revoked_at).not.toBeNull();

    const oldTemporaryLogin = await login(user.email, user.password, ip);
    expect(oldTemporaryLogin.statusCode).toBe(401);

    const newPasswordLogin = await login(user.email, NEW_PASSWORD, ip);
    expect(newPasswordLogin.statusCode).toBe(201);
    const loggedIn = newPasswordLogin.json<{ data: NativeAuthResponse }>().data;
    expect(loggedIn.sessionType).toBe('standard');
    expect(loggedIn.mustChangePassword).toBe(false);

    const profile = await harness!.fastify.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { authorization: `Bearer ${standardSession.token}` },
    });
    expect(profile.statusCode).toBe(200);
    expect(profile.json<{ data: { id: string; username: string } }>().data)
      .toMatchObject({ id: user.id, username: user.email });

    const logout = await harness!.fastify.inject({
      method: 'POST',
      url: '/api/v1/auth/native/logout',
      headers: { authorization: `Bearer ${standardSession.token}` },
    });
    expect(logout.statusCode).toBe(201);
    const afterLogout = await harness!.fastify.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { authorization: `Bearer ${standardSession.token}` },
    });
    expect(afterLogout.statusCode).toBe(401);
  }, 30_000);

  it('rejects expired temporary credentials before creating a session', async () => {
    const user = await createUser({ credentialState: 'expired' });
    const ip = uniqueIp();
    const response = await login(user.email, user.password, ip);
    expect(response.statusCode).toBe(401);

    const sessions = await rows<{ count: number }>(sql`
      SELECT count(*)::int AS count
      FROM taali.auth_sessions
      WHERE user_id = ${user.id}::uuid
    `);
    expect(sessions[0]?.count).toBe(0);
  });

  it('rotates a standard session through the HTTP endpoint and rejects the old token', async () => {
    const user = await createUser({ credentialState: 'standard' });
    const ip = uniqueIp();
    const signedIn = await login(user.email, user.password, ip);
    expect(signedIn.statusCode).toBe(201);
    const original = signedIn.json<{ data: NativeAuthResponse }>().data;
    expect(original.sessionType).toBe('standard');

    const rotated = await harness!.fastify.inject({
      method: 'POST',
      url: '/api/v1/auth/native/rotate',
      headers: { authorization: `Bearer ${original.token}` },
    });
    expect(rotated.statusCode).toBe(201);
    const replacement = rotated.json<{ data: NativeAuthResponse }>().data;
    expect(replacement.sessionType).toBe('standard');
    expect(replacement.token).not.toBe(original.token);

    const replacementRow = await getSession(replacement.token);
    expect(replacementRow?.family_id).toBeDefined();

    const newProfileBeforeReplay = await harness!.fastify.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { authorization: `Bearer ${replacement.token}` },
    });
    expect(newProfileBeforeReplay.statusCode).toBe(200);

    // Reusing the rotated token on an ordinary protected HTTP route must
    // trigger family-wide revocation in AccessTokenGuard validation.
    const replay = await harness!.fastify.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { authorization: `Bearer ${original.token}` },
    });
    expect(replay.statusCode).toBe(401);

    const replacementAfterReplay = await harness!.fastify.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { authorization: `Bearer ${replacement.token}` },
    });
    expect(replacementAfterReplay.statusCode).toBe(401);

    const familyState = await rows<{ total: number; active: number }>(sql`
      SELECT
        count(*)::int AS total,
        count(*) FILTER (WHERE revoked_at IS NULL)::int AS active
      FROM taali.auth_sessions
      WHERE family_id = ${replacementRow!.family_id}::uuid
    `);
    expect(familyState[0]?.total).toBe(2);
    expect(familyState[0]?.active).toBe(0);
  });

  it('locks a repeated failed-login identity and stores only HMAC digests', async () => {
    const user = await createUser();
    const ip = uniqueIp();

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const failed = await login(user.email, 'Wrong-Password-2026!', ip);
      expect(failed.statusCode).toBe(401);
    }

    const blocked = await login(user.email, 'Wrong-Password-2026!', ip);
    expect(blocked.statusCode).toBe(429);

    const emailHash = hmacIdentifier('email', user.email);
    const ipHash = hmacIdentifier('ip', ip);
    const stored = await rows<{ identifier_hash: string; failed_attempts: number }>(sql`
      SELECT identifier_hash, failed_attempts
      FROM taali.auth_login_throttles
      WHERE identifier_hash IN (${emailHash}, ${ipHash})
      ORDER BY identifier_hash
    `);
    expect(stored).toHaveLength(2);
    expect(stored.every((row) => /^[0-9a-f]{64}$/.test(row.identifier_hash))).toBe(true);
    expect(stored.some((row) => row.identifier_hash === user.email || row.identifier_hash === ip)).toBe(false);
    expect(stored.every((row) => row.failed_attempts === 8)).toBe(true);
  }, 30_000);
});
