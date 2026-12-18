import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { argon2id, argon2Verify } from 'hash-wasm';

const databaseRequire = createRequire(
  new URL('../../../packages/database/package.json', import.meta.url),
);
const { Client } = databaseRequire('pg');

const API_BASE_URL =
  process.env.PREVIEW_SMOKE_API_URL ??
  'https://nejat-api-native-auth-preview-native-auth-preview.up.railway.app';
const APPLY = process.env.PREVIEW_SMOKE_APPLY === '1';
const EXPECTED_DB_HOST = 'postgres-bawz.railway.internal';
const ARGON2 = Object.freeze({
  memorySize: 19_456,
  iterations: 2,
  parallelism: 1,
  hashLength: 32,
});
const SALT_LENGTH = 16;
let shutdownRequested = false;

process.on('SIGTERM', () => {
  shutdownRequested = true;
  safeLog('termination requested; completing cleanup before exit');
});
process.on('SIGINT', () => {
  shutdownRequested = true;
  safeLog('interrupt requested; completing cleanup before exit');
});

function assertNotStopping() {
  assert(!shutdownRequested, 'Shutdown requested; stopping tests and restoring the account');
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function safeLog(message) {
  process.stdout.write(`[native-auth-preview-smoke] ${message}\n`);
}

async function hashPassword(password) {
  return await argon2id({
    password,
    salt: randomBytes(SALT_LENGTH),
    ...ARGON2,
    outputType: 'encoded',
  });
}

function hmacEmail(email, secret) {
  return createHmac('sha256', secret)
    .update(`email:${email.trim().toLowerCase()}`)
    .digest('hex');
}

async function requestJson(path, options = {}) {
  const response = await fetch(new URL(path, API_BASE_URL), {
    ...options,
    headers: {
      'content-type': 'application/json',
      'user-agent': 'nejat-native-auth-preview-smoke/1.0',
      ...(options.headers ?? {}),
    },
    signal: AbortSignal.timeout(15_000),
  });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`API returned non-JSON response for ${path}`);
  }
  return { status: response.status, body };
}

function dataOf(result, expectedStatus, label) {
  assert(result.status === expectedStatus, `${label}: unexpected HTTP status ${result.status}`);
  assert(result.body && typeof result.body === 'object', `${label}: response body missing`);
  return result.body.data;
}

async function inspectDatabase(client) {
  const target = new URL(process.env.DATABASE_URL);
  assert(
    target.hostname === EXPECTED_DB_HOST,
    'Refusing to use a database outside the private preview PostgreSQL endpoint',
  );
  assert(target.port === '5432', 'Unexpected private PostgreSQL port');
  assert(
    target.pathname.replace(/^\/+/, '') === 'railway',
    'Unexpected preview database name',
  );

  const apiUrl = new URL(API_BASE_URL);
  assert(apiUrl.protocol === 'https:', 'Preview API must use HTTPS');
  assert(
    apiUrl.hostname === 'nejat-api-native-auth-preview-native-auth-preview.up.railway.app',
    'Refusing to call an API outside the native-auth preview deployment',
  );

  const schema = await client.query(
    `SELECT
       to_regclass('taali.users') IS NOT NULL AS users,
       to_regclass('taali.user_auth_credentials') IS NOT NULL AS credentials,
       to_regclass('taali.auth_sessions') IS NOT NULL AS sessions,
       to_regclass('taali.auth_login_throttles') IS NOT NULL AS throttles,
       to_regclass('taali.organization_memberships') IS NOT NULL AS memberships,
       to_regclass('taali.membership_roles') IS NOT NULL AS membership_roles,
       to_regclass('taali.platform_role_assignments') IS NOT NULL AS platform_roles,
       to_regclass('taali.project_members') IS NOT NULL AS project_members,
       to_regclass('taali.platform_owner') IS NOT NULL AS platform_owner`,
  );
  const row = schema.rows[0];
  assert(
    row &&
      Object.values(row).every(Boolean),
    'Required preview schema is incomplete; no writes are permitted',
  );

  const throttleColumns = await client.query(
    `SELECT column_name
       FROM information_schema.columns
      WHERE table_schema = 'taali'
        AND table_name = 'auth_login_throttles'`,
  );
  const requiredThrottleColumns = new Set([
    'identifier_hash',
    'failed_attempts',
    'window_started_at',
    'locked_until',
    'updated_at',
  ]);
  assert(
    [...requiredThrottleColumns].every((name) =>
      throttleColumns.rows.some((column) => column.column_name === name),
    ),
    'Unexpected auth_login_throttles schema',
  );

  const accountColumns = await client.query(
    `SELECT table_name, column_name
       FROM information_schema.columns
      WHERE table_schema = 'taali'
        AND table_name = ANY($1::text[])`,
    [['users', 'user_auth_credentials', 'auth_sessions']],
  );
  const actual = new Set(
    accountColumns.rows.map((column) => `${column.table_name}.${column.column_name}`),
  );
  const expected = [
    'users.id', 'users.username', 'users.email', 'users.full_name', 'users.status',
    'user_auth_credentials.user_id', 'user_auth_credentials.password_hash',
    'user_auth_credentials.must_change_password',
    'user_auth_credentials.temporary_password_expires_at',
    'user_auth_credentials.password_changed_at',
    'user_auth_credentials.updated_at',
    'auth_sessions.user_id', 'auth_sessions.revoked_at',
  ];
  assert(expected.every((column) => actual.has(column)), 'Unexpected identity schema');

  const health = await requestJson('/api/v1/health');
  assert(
    health.status === 200 && health.body?.status === 'ok',
    'Preview API health check failed',
  );
}

async function verifyNoAssignments(client, userId) {
  const result = await client.query(
    `SELECT
       (SELECT count(*)::int FROM taali.organization_memberships WHERE user_id = $1::uuid) AS memberships,
       (SELECT count(*)::int FROM taali.membership_roles WHERE user_id = $1::uuid) AS membership_roles,
       (SELECT count(*)::int FROM taali.platform_role_assignments WHERE user_id = $1::uuid) AS platform_roles,
       (SELECT count(*)::int FROM taali.project_members WHERE user_id = $1::uuid) AS project_members,
       (SELECT count(*)::int FROM taali.platform_owner WHERE user_id = $1::uuid) AS platform_owner`,
    [userId],
  );
  const counts = result.rows[0];
  assert(
    counts && Object.values(counts).every((count) => count === 0),
    'Test account unexpectedly has a role, membership, project assignment or owner record',
  );
}

async function runApply(client) {
  const hmacSecret = process.env.NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET;
  assert(
    typeof hmacSecret === 'string' && Buffer.byteLength(hmacSecret, 'utf8') >= 32,
    'Existing preview API HMAC secret reference is unavailable',
  );

  const id = randomUUID();
  const email = `preview-smoke-${id}@example.test`;
  const temporaryPassword = randomBytes(32).toString('base64url');
  const newPassword = randomBytes(36).toString('base64url');
  const initialHash = await hashPassword(temporaryPassword);
  const newHash = await hashPassword(newPassword);
  const emailHash = hmacEmail(email, hmacSecret);
  const throttleBaselineResult = await client.query(
    'SELECT identifier_hash FROM taali.auth_login_throttles',
  );
  const throttleBaseline = new Set(
    throttleBaselineResult.rows.map((row) => row.identifier_hash),
  );
  let provisioned = false;
  let restoreError;

  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO taali.users (id, username, email, full_name, status)
       VALUES ($1::uuid, $2, $2, $3, 'active')`,
      [id, email, `Native Auth Preview ${id}`],
    );
    await client.query(
      `INSERT INTO taali.user_auth_credentials
         (user_id, password_hash, must_change_password,
          temporary_password_expires_at, password_changed_at)
       VALUES ($1::uuid, $2, true, now() + interval '24 hours', NULL)`,
      [id, initialHash],
    );
    await client.query('COMMIT');
    provisioned = true;
    safeLog(`temporary account provisioned (id ${id}) without role or membership`);
    assertNotStopping();

    await verifyNoAssignments(client, id);

    const firstLogin = dataOf(
      await requestJson('/api/v1/auth/native/login', {
        method: 'POST',
        body: JSON.stringify({ email, password: temporaryPassword }),
      }),
      201,
      'temporary login',
    );
    assert(
      firstLogin.sessionType === 'password_change' &&
        firstLogin.mustChangePassword === true &&
        /^[A-Za-z0-9_-]{43}$/.test(firstLogin.token ?? ''),
      'Temporary login did not produce the expected restricted session',
    );
    assertNotStopping();
    safeLog('temporary-password login passed');

    const restrictedProfile = await requestJson('/api/v1/me', {
      headers: { authorization: `Bearer ${firstLogin.token}` },
    });
    assert(restrictedProfile.status === 401, 'Temporary session accessed the protected profile');
    assertNotStopping();
    safeLog('temporary-session access restriction passed');

    const changed = dataOf(
      await requestJson('/api/v1/auth/native/change-password', {
        method: 'POST',
        headers: { authorization: `Bearer ${firstLogin.token}` },
        body: JSON.stringify({ newPassword }),
      }),
      201,
      'password change',
    );
    assert(
      changed.sessionType === 'standard' &&
        changed.mustChangePassword === false &&
        /^[A-Za-z0-9_-]{43}$/.test(changed.token ?? ''),
      'Password change did not produce a standard session',
    );
    assertNotStopping();
    safeLog('forced password change passed');

    const profile = await requestJson('/api/v1/me', {
      headers: { authorization: `Bearer ${changed.token}` },
    });
    assert(
      profile.status === 200 &&
        profile.body?.data?.id === id &&
        profile.body?.data?.username === email,
      'Standard session could not access its own profile',
    );
    assertNotStopping();
    safeLog('authenticated profile request passed');

    const secondLogin = dataOf(
      await requestJson('/api/v1/auth/native/login', {
        method: 'POST',
        body: JSON.stringify({ email, password: newPassword }),
      }),
      201,
      'new-password login',
    );
    assert(
      secondLogin.sessionType === 'standard' &&
        secondLogin.mustChangePassword === false,
      'New password did not authenticate as a standard session',
    );
    assertNotStopping();
    safeLog('new-password login passed');

    const logout = dataOf(
      await requestJson('/api/v1/auth/native/logout', {
        method: 'POST',
        headers: { authorization: `Bearer ${secondLogin.token}` },
      }),
      201,
      'logout',
    );
    assert(logout?.signedOut === true, 'Logout did not report success');

    const afterLogout = await requestJson('/api/v1/me', {
      headers: { authorization: `Bearer ${secondLogin.token}` },
    });
    assert(afterLogout.status === 401, 'Logged-out session remained usable');
    assertNotStopping();
    safeLog('logout and session revocation passed');
  } finally {
    if (provisioned) {
      try {
        await client.query('BEGIN');
        await client.query(
          `UPDATE taali.auth_sessions
              SET revoked_at = COALESCE(revoked_at, now())
            WHERE user_id = $1::uuid`,
          [id],
        );
        await client.query(
          `UPDATE taali.user_auth_credentials
              SET password_hash = $2,
                  must_change_password = true,
                  temporary_password_expires_at = now() + interval '24 hours',
                  password_changed_at = NULL,
                  updated_at = now()
            WHERE user_id = $1::uuid`,
          [id, initialHash],
        );
        await client.query(
          `DELETE FROM taali.auth_login_throttles
            WHERE identifier_hash = $1`,
          [emailHash],
        );
        await client.query('COMMIT');

        const remainingThrottleRows = await client.query(
          'SELECT identifier_hash FROM taali.auth_login_throttles',
        );
        const unexpectedThrottleRows = remainingThrottleRows.rows.filter(
          (row) => !throttleBaseline.has(row.identifier_hash),
        );
        assert(
          unexpectedThrottleRows.length === 0,
          'Unexpected new login-throttle entries remain; manual preview cleanup is required',
        );

        const restored = await client.query(
          `SELECT
             c.password_hash = $2 AS original_hash_restored,
             c.must_change_password AS must_change_password,
             c.temporary_password_expires_at > now() AS temporary_password_valid,
             c.password_changed_at IS NULL AS password_changed_at_cleared,
             (SELECT count(*)::int FROM taali.auth_sessions
               WHERE user_id = $1::uuid AND revoked_at IS NULL) AS active_sessions
           FROM taali.user_auth_credentials c
          WHERE c.user_id = $1::uuid`,
          [id, initialHash],
        );
        const state = restored.rows[0];
        assert(
          state &&
            state.original_hash_restored === true &&
            state.must_change_password === true &&
            state.temporary_password_valid === true &&
            state.password_changed_at_cleared === true &&
            state.active_sessions === 0,
          'Account restore verification failed',
        );
        await verifyNoAssignments(client, id);
        safeLog('account restored to temporary-password state; all sessions revoked');
      } catch {
        restoreError = new Error('RESTORE_FAILED: manual review is required in native-auth-preview');
        try {
          await client.query('ROLLBACK');
        } catch {
          // Preserve the original restore failure.
        }
      }
    }
  }

  if (restoreError) throw restoreError;
}

async function selfTest() {
  const password = randomBytes(24).toString('base64url');
  const hash = await hashPassword(password);
  assert(
    await argon2Verify({ password, hash }),
    'Argon2id self-test failed',
  );
  assert(
    !(await argon2Verify({ password: `${password}-wrong`, hash })),
    'Argon2id negative self-test failed',
  );
  safeLog('Argon2id parameters and verification self-test passed');
}

async function main() {
  if (process.argv.includes('--self-test')) {
    await selfTest();
    return;
  }

  assert(process.env.DATABASE_URL, 'DATABASE_URL is required');
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 20_000,
    query_timeout: 20_000,
    application_name: 'nejat-native-auth-preview-smoke',
    ssl: false,
  });

  try {
    await client.connect();
    await client.query('BEGIN READ ONLY');
    await inspectDatabase(client);
    await client.query('ROLLBACK');
    safeLog('private database and HTTPS API preflight passed');

    if (!APPLY) {
      safeLog('DRY_RUN_ONLY: no database records were inserted, updated or deleted');
      return;
    }

    await runApply(client);
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : 'unknown failure';
  safeLog(message.startsWith('RESTORE_FAILED') ? message : 'job failed; inspect bounded Railway logs');
  process.exitCode = 1;
});
