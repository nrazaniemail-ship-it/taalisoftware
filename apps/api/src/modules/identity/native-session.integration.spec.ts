import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import {
  closeDatabase,
  createDatabase,
  inspectDatabaseTarget,
} from '@taali/database';
import type { DatabaseInstance } from '@taali/database';
import { NativeSessionService } from './native-session.service';
import { hashSessionToken } from './native-session-token';

const enabled = process.env.NATIVE_AUTH_INTEGRATION === '1';
const integration = describe.skipIf(!enabled);

const EXPECTED_DATABASE = 'nejat_native_auth_test';
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

interface Rows<T> {
  rows: T[];
}

interface SessionRecord {
  id: string;
  user_id: string;
  family_id: string;
  token_hash: string;
  session_type: string;
  expires_at: Date | string;
  last_used_at: Date | string | null;
  revoked_at: Date | string | null;
  replaced_by_session_id: string | null;
}

integration('Native session PostgreSQL integration', () => {
  let db: DatabaseInstance | undefined;
  let service!: NativeSessionService;
  let userId: string;

  function getDatabase(): DatabaseInstance {
    if (!db) throw new Error('Integration database has not been initialized');
    return db;
  }

  async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
    const result = await getDatabase().execute(query) as unknown as Rows<T>;
    return result.rows;
  }

  async function createActiveUser(): Promise<string> {
    const id = randomUUID();

    await db.execute(sql`
      INSERT INTO taali.users (
        id,
        email,
        full_name,
        status
      )
      VALUES (
        ${id}::uuid,
        ${`native-auth-${id}@integration.invalid`},
        ${`Native Auth Integration ${id}`},
        'active'
      )
    `);

    return id;
  }

  async function getSessionByHash(token: string): Promise<SessionRecord | undefined> {
    const result = await rows<SessionRecord>(sql`
      SELECT
        id, user_id, family_id, token_hash, session_type,
        expires_at, last_used_at, revoked_at, replaced_by_session_id
      FROM taali.auth_sessions
      WHERE token_hash = ${hashSessionToken(token)}
      LIMIT 1
    `);
    return result[0];
  }

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is required for Native Auth integration tests');
    }

    let target: URL;
    try {
      target = new URL(connectionString);
    } catch {
      throw new Error('DATABASE_URL is not a valid PostgreSQL connection URL');
    }

    const hostname = target.hostname.toLowerCase();
    const databaseName = decodeURIComponent(target.pathname.replace(/^\/+/, ''));

    if (!LOOPBACK_HOSTS.has(hostname)) {
      throw new Error(
        'Native Auth integration tests only allow a loopback PostgreSQL host',
      );
    }
    if (databaseName !== EXPECTED_DATABASE) {
      throw new Error(
        `Native Auth integration tests require database ${EXPECTED_DATABASE}`,
      );
    }

    db = createDatabase(connectionString);

    try {
      const diagnostics = await inspectDatabaseTarget(db);
      if (
        !diagnostics.databaseMatches ||
        diagnostics.configured.database !== EXPECTED_DATABASE ||
        diagnostics.connected.database !== EXPECTED_DATABASE
      ) {
        throw new Error('Connected PostgreSQL database does not match the test database');
      }

      service = new NativeSessionService(db);
    } catch (error) {
      await closeDatabase(db);
      throw error;
    }
  }, 15_000);

  beforeEach(async () => {
    userId = await createActiveUser();
  });

  afterEach(async () => {
    if (userId) {
      await db.execute(sql`
        DELETE FROM taali.auth_sessions
        WHERE user_id = ${userId}::uuid
      `);
      await db.execute(sql`
        DELETE FROM taali.user_auth_credentials
        WHERE user_id = ${userId}::uuid
      `);
      await db.execute(sql`
        DELETE FROM taali.users
        WHERE id = ${userId}::uuid
      `);
    }
  });

  afterAll(async () => {
    if (db) await closeDatabase(db);
  });

  it('creates a session and stores only its SHA-256 token hash', async () => {
    const created = await service.createSession(userId, 'standard', 'native-auth-test');

    expect(created.token).toBeTruthy();
    expect(created.sessionType).toBe('standard');
    expect(created.expiresAt.getTime()).toBeGreaterThan(Date.now());

    const stored = await getSessionByHash(created.token);
    expect(stored).toBeDefined();
    expect(stored?.id).toBe(created.sessionId);
    expect(stored?.user_id).toBe(userId);
    expect(stored?.family_id).toBe(created.familyId);
    expect(stored?.token_hash).toBe(hashSessionToken(created.token));
    expect(stored?.token_hash).not.toBe(created.token);
    expect(stored?.session_type).toBe('standard');
  });

  it('creates a short-lived password-change session', async () => {
    const created = await service.createSession(userId, 'password_change');

    expect(created.sessionType).toBe('password_change');
    const lifetime = created.expiresAt.getTime() - Date.now();
    expect(lifetime).toBeGreaterThan(0);
    expect(lifetime).toBeLessThanOrEqual(10 * 60 * 1000);
  });

  it('validates an active session against PostgreSQL', async () => {
    const created = await service.createSession(userId);
    const validated = await service.validateSession(created.token);

    expect(validated.sessionId).toBe(created.sessionId);
    expect(validated.userId).toBe(userId);
    expect(validated.familyId).toBe(created.familyId);
    expect(validated.sessionType).toBe('standard');
  });

  it('updates last_used_at when a session is touched', async () => {
    const created = await service.createSession(userId);
    await db.execute(sql`
      UPDATE taali.auth_sessions
      SET last_used_at = now() - interval '2 minutes'
      WHERE id = ${created.sessionId}::uuid
    `);

    await expect(service.touchSession(created.token)).resolves.toBe(true);

    const result = await rows<{ last_used_at: Date | string | null }>(sql`
      SELECT last_used_at
      FROM taali.auth_sessions
      WHERE id = ${created.sessionId}::uuid
    `);
    expect(result[0]?.last_used_at).not.toBeNull();
    expect(new Date(result[0]!.last_used_at as Date | string).getTime())
      .toBeGreaterThan(Date.now() - 60_000);
  });

  it('rotates a session, preserves its family, and links the replacement', async () => {
    const original = await service.createSession(userId);
    const replacement = await service.rotateSession(original.token, 'rotation-test');

    expect(replacement.sessionId).not.toBe(original.sessionId);
    expect(replacement.familyId).toBe(original.familyId);
    expect(replacement.token).not.toBe(original.token);

    const oldRecord = await getSessionByHash(original.token);
    const newRecord = await getSessionByHash(replacement.token);

    expect(oldRecord?.revoked_at).not.toBeNull();
    expect(oldRecord?.replaced_by_session_id).toBe(replacement.sessionId);
    expect(newRecord?.family_id).toBe(original.familyId);
    expect(newRecord?.revoked_at).toBeNull();

    await expect(service.validateSession(replacement.token)).resolves.toMatchObject({
      sessionId: replacement.sessionId,
      familyId: original.familyId,
    });

    // A replay arriving through the same validation path used by AccessTokenGuard
    // must revoke the active replacement before the request is rejected.
    await expect(service.validateSession(original.token)).rejects.toThrow();

    const family = await rows<{ revoked_count: number; active_count: number }>(sql`
      SELECT
        count(*) FILTER (WHERE revoked_at IS NOT NULL)::int AS revoked_count,
        count(*) FILTER (WHERE revoked_at IS NULL)::int AS active_count
      FROM taali.auth_sessions
      WHERE family_id = ${original.familyId}::uuid
    `);
    expect(family[0]?.revoked_count).toBe(2);
    expect(family[0]?.active_count).toBe(0);
    await expect(service.validateSession(replacement.token)).rejects.toThrow();
  });

  it('revokes the active family when a rotated token is replayed', async () => {
    const original = await service.createSession(userId);
    const replacement = await service.rotateSession(original.token);

    await expect(service.rotateSession(original.token)).rejects.toThrow();

    const family = await rows<{ revoked_count: number; active_count: number }>(sql`
      SELECT
        count(*) FILTER (WHERE revoked_at IS NOT NULL)::int AS revoked_count,
        count(*) FILTER (WHERE revoked_at IS NULL)::int AS active_count
      FROM taali.auth_sessions
      WHERE family_id = ${original.familyId}::uuid
    `);

    expect(family[0]?.revoked_count).toBe(2);
    expect(family[0]?.active_count).toBe(0);
    await expect(service.validateSession(replacement.token)).rejects.toThrow();
  });

  it('rejects an expired session', async () => {
    const created = await service.createSession(userId);
    await db.execute(sql`
      UPDATE taali.auth_sessions
      SET created_at = now() - interval '2 seconds', expires_at = now() - interval '1 second'
      WHERE id = ${created.sessionId}::uuid
    `);

    await expect(service.validateSession(created.token)).rejects.toThrow();
    await expect(service.touchSession(created.token)).resolves.toBe(false);
  });

  it('rejects sessions belonging to an inactive account', async () => {
    const created = await service.createSession(userId);
    await db.execute(sql`
      UPDATE taali.users
      SET status = 'disabled'
      WHERE id = ${userId}::uuid
    `);

    await expect(service.validateSession(created.token)).rejects.toThrow();
    await expect(service.touchSession(created.token)).resolves.toBe(false);
  });

  it('revokes a single session', async () => {
    const created = await service.createSession(userId);

    await service.revokeSession(created.token);

    const stored = await getSessionByHash(created.token);
    expect(stored?.revoked_at).not.toBeNull();
    await expect(service.validateSession(created.token)).rejects.toThrow();
  });

  it('revokes every active session in a family', async () => {
    const first = await service.createSession(userId);
    const second = await service.createSession(userId);

    // Create a second session in the first session's family through rotation.
    const rotated = await service.rotateSession(first.token);
    expect(rotated.familyId).toBe(first.familyId);
    expect(second.familyId).not.toBe(first.familyId);

    await service.revokeFamily(first.familyId);

    await expect(service.validateSession(rotated.token)).rejects.toThrow();
    await expect(service.validateSession(second.token)).resolves.toMatchObject({
      sessionId: second.sessionId,
    });
  });

  it('serializes concurrent rotations and revokes the family on replay', async () => {
    const original = await service.createSession(userId);

    const outcomes = await Promise.allSettled([
      service.rotateSession(original.token),
      service.rotateSession(original.token),
    ]);

    const fulfilled = outcomes.filter(
      (outcome): outcome is PromiseFulfilledResult<Awaited<ReturnType<NativeSessionService['rotateSession']>>> =>
        outcome.status === 'fulfilled',
    );
    const rejected = outcomes.filter((outcome) => outcome.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const family = await rows<{ active_count: number }>(sql`
      SELECT count(*)::int AS active_count
      FROM taali.auth_sessions
      WHERE family_id = ${original.familyId}::uuid
        AND revoked_at IS NULL
    `);
    expect(family[0]?.active_count).toBe(0);

    const winningToken = fulfilled[0]!.value.token;
    await expect(service.validateSession(winningToken)).rejects.toThrow();
  });
});
