import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreAccount } from './native-auth-preview-smoke.mjs';

function createFakeClient({ failOnCredentialUpdate = false } = {}) {
  const state = {
    transaction: false,
    committed: false,
    rolledBack: false,
    sessionsRevoked: false,
    credentialRestored: false,
    throttleDeleted: false,
    statements: [],
  };
  return {
    state,
    async query(statement, params = []) {
      const sql = String(statement).replace(/\\s+/g, ' ').trim();
      state.statements.push(sql);
      if (sql === 'BEGIN') { state.transaction = true; return { rows: [] }; }
      if (sql === 'COMMIT') { state.transaction = false; state.committed = true; return { rows: [] }; }
      if (sql === 'ROLLBACK') { state.transaction = false; state.rolledBack = true; return { rows: [] }; }
      if (sql.startsWith('UPDATE taali.auth_sessions')) {
        assert.equal(params[0], 'test-user-id');
        state.sessionsRevoked = true;
        return { rows: [] };
      }
      if (sql.startsWith('UPDATE taali.user_auth_credentials')) {
        if (failOnCredentialUpdate) throw new Error('simulated restore failure');
        assert.equal(params[0], 'test-user-id');
        assert.equal(params[1], 'original-argon-hash');
        state.credentialRestored = true;
        return { rows: [] };
      }
      if (sql.startsWith('DELETE FROM taali.auth_login_throttles')) {
        assert.equal(params[0], 'test-email-hmac');
        state.throttleDeleted = true;
        return { rows: [] };
      }
      if (sql.startsWith('SELECT c.password_hash = $2')) {
        return { rows: [{
          original_hash_restored: state.credentialRestored,
          must_change_password: state.credentialRestored,
          temporary_password_valid: state.credentialRestored,
          password_changed_at_cleared: state.credentialRestored,
          active_sessions: state.sessionsRevoked ? 0 : 1,
        }] };
      }
      if (sql.startsWith('SELECT identifier_hash FROM taali.auth_login_throttles')) {
        return { rows: state.throttleDeleted ? [] : [{ identifier_hash: 'test-email-hmac' }] };
      }
      if (sql.startsWith('SELECT (SELECT count(*)::int FROM taali.organization_memberships')) {
        return { rows: [{
          memberships: 0,
          membership_roles: 0,
          platform_roles: 0,
          project_members: 0,
          platform_owner: 0,
        }] };
      }
      throw new Error(`Unexpected SQL in restore test: ${sql}`);
    },
  };
}

test('restore revokes sessions, restores temporary credential and removes only test email throttle', async () => {
  const client = createFakeClient();
  await restoreAccount(client, {
    id: 'test-user-id',
    initialHash: 'original-argon-hash',
    emailHash: 'test-email-hmac',
  });

  assert.equal(client.state.committed, true);
  assert.equal(client.state.rolledBack, false);
  assert.equal(client.state.sessionsRevoked, true);
  assert.equal(client.state.credentialRestored, true);
  assert.equal(client.state.throttleDeleted, true);
  assert.equal(
    client.state.statements.some((sql) => /^DELETE FROM taali\\.(users|user_auth_credentials|auth_sessions)/.test(sql)),
    false,
    'restore must not delete the account or credential/session history',
  );
  assert.equal(
    client.state.statements.some((sql) => sql === 'DELETE FROM taali.auth_login_throttles'),
    false,
    'restore must not perform broad throttle cleanup',
  );
});

test('restore rolls back the complete restore transaction when a statement fails', async () => {
  const client = createFakeClient({ failOnCredentialUpdate: true });
  await assert.rejects(
    restoreAccount(client, {
      id: 'test-user-id',
      initialHash: 'original-argon-hash',
      emailHash: 'test-email-hmac',
    }),
    /simulated restore failure/,
  );
  assert.equal(client.state.committed, false);
  assert.equal(client.state.rolledBack, true);
});
