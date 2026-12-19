import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import { MailService } from '../mail/mail.service';
import { appBaseUrl, auditIp } from './credential-issuer.service';
import { passwordResetEmail } from './credential-mail';
import { assertPasswordPolicy } from './password-policy';
import { PasswordHasherService } from './password-hasher.service';

interface QueryRows<T> { rows: T[] }

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const MAX_REQUESTS_PER_HOUR = 5;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function generateResetToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashResetToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

@Injectable()
export class PasswordRecoveryService {
  private readonly logger = new Logger(PasswordRecoveryService.name);

  constructor(
    @Inject(DATABASE) private readonly db: NodePgDatabase,
    @Inject(PasswordHasherService) private readonly passwords: PasswordHasherService,
    @Inject(MailService) private readonly mail: MailService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  private ttlMinutes(): number {
    const value = Number(this.config.get<string>('PASSWORD_RESET_TTL_MINUTES') ?? 30);
    return Number.isFinite(value) && value >= 5 && value <= 24 * 60 ? value : 30;
  }

  /**
   * Starts recovery. Callers must answer every request identically; this method
   * never reveals whether the address belongs to an account and swallows all
   * delivery errors after logging a non-identifying reason.
   */
  async request(emailInput: unknown, ip?: string): Promise<void> {
    try {
      const email = typeof emailInput === 'string' ? emailInput.trim().toLowerCase() : '';
      if (!email || email.length > 320 || !EMAIL_PATTERN.test(email)) return;
      if (!this.mail.isConfigured() || !appBaseUrl(this.config)) {
        this.logger.warn('Password recovery requested but SMTP/APP_BASE_URL is not configured');
        return;
      }

      const found = await this.db.execute(sql`
        SELECT u.id, u.full_name,
          (SELECT count(*) FROM taali.password_reset_tokens t
            WHERE t.user_id = u.id AND t.created_at > now() - interval '1 hour')::int AS recent
        FROM taali.users u
        WHERE lower(u.email) = ${email} AND u.status = 'active'
          -- Recovery restores access; it never provisions an account nobody issued credentials for.
          AND EXISTS (SELECT 1 FROM taali.user_auth_credentials c WHERE c.user_id = u.id)
        LIMIT 1
      `) as unknown as QueryRows<{ id: string; full_name: string; recent: number }>;
      const user = found.rows[0];
      if (!user || user.recent >= MAX_REQUESTS_PER_HOUR) return;

      const token = generateResetToken();
      const tokenHash = hashResetToken(token);
      const expiresAt = new Date(Date.now() + this.ttlMinutes() * 60_000);
      const outboxId = randomUUID();
      const ipAddress = auditIp(ip);

      await this.db.transaction(async (tx) => {
        await tx.execute(sql`
          UPDATE taali.password_reset_tokens SET consumed_at = now()
          WHERE user_id = ${user.id}::uuid AND consumed_at IS NULL
        `);
        await tx.execute(sql`
          INSERT INTO taali.password_reset_tokens (user_id, token_hash, expires_at)
          VALUES (${user.id}::uuid, ${tokenHash}, ${expiresAt.toISOString()}::timestamptz)
        `);
        await tx.execute(sql`
          INSERT INTO taali.email_outbox (id, user_id, to_email, kind, status, attempts)
          VALUES (${outboxId}::uuid, ${user.id}::uuid, ${email}, 'password_reset', 'pending', 1)
        `);
        await tx.execute(sql`
          INSERT INTO taali.audit_events (event_type, entity_type, entity_id, ip_address)
          VALUES ('auth.password_reset.requested', 'user', ${user.id}::uuid, ${ipAddress}::inet)
        `);
      });

      const message = passwordResetEmail({
        fullName: user.full_name,
        resetUrl: `${appBaseUrl(this.config)}/reset-password?token=${token}`,
        expiresAt,
      });
      try {
        await this.mail.send({ to: email, ...message });
        await this.db.execute(sql`
          UPDATE taali.email_outbox SET status = 'sent', sent_at = now() WHERE id = ${outboxId}::uuid
        `);
      } catch (error) {
        const reason = (error instanceof Error ? error.message : 'delivery failed').slice(0, 200);
        await this.db.execute(sql`
          UPDATE taali.email_outbox SET status = 'failed', last_error = ${reason} WHERE id = ${outboxId}::uuid
        `);
      }
    } catch (error) {
      this.logger.warn(`Password recovery request failed: ${error instanceof Error ? error.message.slice(0, 120) : 'error'}`);
    }
  }

  /** Consumes a recovery token, sets the new password and revokes all sessions. */
  async reset(tokenInput: unknown, newPassword: unknown, ip?: string): Promise<void> {
    const token = typeof tokenInput === 'string' ? tokenInput.trim() : '';
    if (!TOKEN_PATTERN.test(token)) {
      throw new UnauthorizedException('پیوند بازیابی نامعتبر یا منقضی شده است.');
    }
    assertPasswordPolicy(newPassword);
    const passwordHash = await this.passwords.hashPassword(newPassword as string);
    const tokenHash = hashResetToken(token);
    const ipAddress = auditIp(ip);

    await this.db.transaction(async (tx) => {
      const selected = await tx.execute(sql`
        SELECT t.id, t.user_id, u.email
        FROM taali.password_reset_tokens t
        INNER JOIN taali.users u ON u.id = t.user_id
        WHERE t.token_hash = ${tokenHash}
          AND t.consumed_at IS NULL
          AND t.expires_at > now()
          AND u.status = 'active'
        FOR UPDATE OF t
      `) as unknown as QueryRows<{ id: string; user_id: string; email: string | null }>;
      const row = selected.rows[0];
      if (!row) throw new UnauthorizedException('پیوند بازیابی نامعتبر یا منقضی شده است.');

      // The new password must not contain the account's own e-mail local part.
      assertPasswordPolicy(newPassword, { email: row.email });

      await tx.execute(sql`
        UPDATE taali.password_reset_tokens SET consumed_at = now() WHERE id = ${row.id}::uuid
      `);
      await tx.execute(sql`
        INSERT INTO taali.user_auth_credentials (
          user_id, password_hash, must_change_password, temporary_password_expires_at,
          password_changed_at, created_at, updated_at
        )
        VALUES (${row.user_id}::uuid, ${passwordHash}, false, NULL, now(), now(), now())
        ON CONFLICT (user_id) DO UPDATE SET
          password_hash = EXCLUDED.password_hash,
          must_change_password = false,
          temporary_password_expires_at = NULL,
          password_changed_at = now(),
          updated_at = now()
      `);
      await tx.execute(sql`
        UPDATE taali.auth_sessions SET revoked_at = COALESCE(revoked_at, now())
        WHERE user_id = ${row.user_id}::uuid AND revoked_at IS NULL
      `);
      await tx.execute(sql`
        INSERT INTO taali.audit_events (event_type, entity_type, entity_id, actor_user_id, ip_address)
        VALUES ('auth.password_reset.completed', 'user', ${row.user_id}::uuid,
                ${row.user_id}::uuid, ${ipAddress}::inet)
      `);
    });
  }
}
