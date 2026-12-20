/**
 * Operator tool for a lost authenticator device: removes a user's second factor.
 *   pnpm --filter @taali/api mfa:reset user@example.com
 * Requires server access (DATABASE_URL). Sessions are revoked so the change is immediate.
 */
import { sql } from 'drizzle-orm';
import { closeDatabase, createDatabase } from '@taali/database';

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  const email = (process.env.TARGET_EMAIL ?? process.argv[2] ?? '').trim().toLowerCase();
  if (!url) throw new Error('DATABASE_URL is required');
  if (!email) throw new Error('Usage: pnpm --filter @taali/api mfa:reset user@example.com');
  const db = createDatabase(url);
  try {
    await db.transaction(async (tx) => {
      const user = await tx.execute(sql`SELECT id FROM taali.users WHERE lower(email) = ${email}`) as unknown as { rows: Array<{ id: string }> };
      const id = user.rows[0]?.id;
      if (!id) throw new Error('No user with that email.');
      await tx.execute(sql`DELETE FROM taali.user_totp WHERE user_id = ${id}::uuid`);
      await tx.execute(sql`DELETE FROM taali.user_totp_recovery_codes WHERE user_id = ${id}::uuid`);
      await tx.execute(sql`DELETE FROM taali.mfa_login_challenges WHERE user_id = ${id}::uuid`);
      await tx.execute(sql`UPDATE taali.auth_sessions SET revoked_at = now() WHERE user_id = ${id}::uuid AND revoked_at IS NULL`);
      await tx.execute(sql`
        INSERT INTO taali.audit_events (event_type, entity_type, entity_id)
        VALUES ('auth.mfa.reset_by_operator', 'user', ${id}::uuid)`);
    });
    console.log(`Two-factor authentication removed for ${email}. The user must sign in again and may re-enable it.`);
  } finally {
    await closeDatabase(db);
  }
}

main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
