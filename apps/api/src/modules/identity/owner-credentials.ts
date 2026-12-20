import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { assertPasswordPolicy } from './password-policy';

interface QueryRows<T> { rows: T[] }
interface Hasher { hashPassword(password: string): Promise<string> }

export interface SetOwnerCredentialsOptions {
  email: string;
  password: string;
  fullName?: string;
  /** When true (default) the first login must replace the password. */
  forceChange?: boolean;
}

const OWNER_ROLE_CODE = 'nejat_admin';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Operator-run (CLI) path that sets the primary owner's login credentials.
 * The password is supplied at run time and is never stored in source or logs;
 * only its Argon2id hash is written. Registers the owner when none exists yet.
 */
export async function setOwnerCredentials(
  db: NodePgDatabase,
  hasher: Hasher,
  options: SetOwnerCredentialsOptions,
): Promise<{ userId: string; email: string; forceChange: boolean }> {
  const email = options.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 320) throw new Error('ایمیل مالک معتبر نیست.');
  assertPasswordPolicy(options.password, { email });
  const forceChange = options.forceChange !== false;
  const fullName = options.fullName?.trim() || 'مالک نرم‌افزار نجات';
  const passwordHash = await hasher.hashPassword(options.password);

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('nejat:primary-owner-bootstrap'))`);
    const registered = await tx.execute(sql`
      SELECT po.user_id AS "userId", lower(u.email) AS email
      FROM taali.platform_owner po JOIN taali.users u ON u.id = po.user_id
      WHERE po.singleton = 1
    `) as unknown as QueryRows<{ userId: string; email: string | null }>;

    let userId: string;
    if (registered.rows[0]) {
      if (registered.rows[0].email !== email) {
        throw new Error('مالک اصلی با ایمیل دیگری ثبت شده است؛ ایمیل مالک را تغییر ندهید.');
      }
      userId = registered.rows[0].userId;
    } else {
      const existing = await tx.execute(sql`
        SELECT id, status, external_subject AS "externalSubject" FROM taali.users
        WHERE lower(email) = ${email} OR lower(username) = ${email}
      `) as unknown as QueryRows<{ id: string; status: string; externalSubject: string | null }>;
      if (existing.rows.length > 1) throw new Error('هویت مالک مبهم است؛ بررسی دستی لازم است.');
      const found = existing.rows[0];
      if (found && (found.status !== 'active' || found.externalSubject)) {
        throw new Error('حساب موجود با این ایمیل را نمی‌توان مالک اصلی کرد.');
      }
      if (found) {
        userId = found.id;
        await tx.execute(sql`UPDATE taali.users SET username = ${email}, email = ${email}, updated_at = now() WHERE id = ${userId}::uuid`);
      } else {
        const inserted = await tx.execute(sql`
          INSERT INTO taali.users (id, username, email, full_name, status)
          VALUES (gen_random_uuid(), ${email}, ${email}, ${fullName}, 'active') RETURNING id
        `) as unknown as QueryRows<{ id: string }>;
        userId = inserted.rows[0]?.id as string;
      }
      const role = await tx.execute(sql`SELECT id FROM taali.roles WHERE code = ${OWNER_ROLE_CODE}`) as unknown as QueryRows<{ id: string }>;
      if (!role.rows[0]) throw new Error('نقش مالک در پایگاه‌داده نیست؛ ابتدا migrationها را اجرا کنید.');
      await tx.execute(sql`
        INSERT INTO taali.platform_role_assignments (id, user_id, role_id, scope_type, scope_id, granted_by, granted_at)
        VALUES (gen_random_uuid(), ${userId}::uuid, ${role.rows[0].id}::uuid, 'center', NULL, NULL, now())
        ON CONFLICT DO NOTHING
      `);
      await tx.execute(sql`INSERT INTO taali.platform_owner (singleton, user_id, created_at) VALUES (1, ${userId}::uuid, now())`);
    }

    const expires = new Date(Date.now() + 24 * 3_600_000).toISOString();
    await tx.execute(sql`
      INSERT INTO taali.user_auth_credentials (
        user_id, password_hash, must_change_password, temporary_password_expires_at,
        password_changed_at, created_at, updated_at)
      VALUES (${userId}::uuid, ${passwordHash}, ${forceChange},
              ${forceChange ? expires : null}::timestamptz,
              ${forceChange ? null : new Date().toISOString()}::timestamptz, now(), now())
      ON CONFLICT (user_id) DO UPDATE SET
        password_hash = EXCLUDED.password_hash,
        must_change_password = EXCLUDED.must_change_password,
        temporary_password_expires_at = EXCLUDED.temporary_password_expires_at,
        password_changed_at = EXCLUDED.password_changed_at,
        updated_at = now()
    `);
    await tx.execute(sql`
      UPDATE taali.auth_sessions SET revoked_at = COALESCE(revoked_at, now())
      WHERE user_id = ${userId}::uuid AND revoked_at IS NULL
    `);
    await tx.execute(sql`
      INSERT INTO taali.audit_events (event_type, entity_type, entity_id, metadata)
      VALUES ('auth.owner.credentials_set', 'user', ${userId}::uuid, ${JSON.stringify({ forceChange })}::jsonb)
    `);
    return { userId, email, forceChange };
  });
}
