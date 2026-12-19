import { randomUUID } from 'node:crypto';
import net from 'node:net';
import {
  BadRequestException, Inject, Injectable, NotFoundException, ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import { MailDeliveryError, MailService } from '../mail/mail.service';
import { credentialsEmail } from './credential-mail';
import { PasswordHasherService } from './password-hasher.service';
import { generateTemporaryPassword } from './temporary-password';

interface QueryRows<T> { rows: T[] }

export interface CredentialIssueResult {
  emailStatus: 'sent';
  expiresAt: Date;
  email: string;
}

export interface CredentialIssueFailure {
  emailStatus: 'failed';
}

export function appBaseUrl(config: ConfigService): string {
  return (config.get<string>('APP_BASE_URL') ?? '').trim().replace(/\/+$/, '');
}

export function auditIp(ip?: string): string | null {
  return ip && net.isIP(ip) ? ip : null;
}

/**
 * Issues a random, single-use temporary password for an existing active account
 * and delivers it by e-mail.
 *
 * Ordering matters: the e-mail is sent first and the credential is replaced only
 * after SMTP accepted it, so a mail outage can never lock out a user who already
 * has a working password. The raw password lives only in this call frame; the
 * database receives the Argon2id hash and the outbox never contains the secret.
 */
@Injectable()
export class CredentialIssuerService {
  constructor(
    @Inject(DATABASE) private readonly db: NodePgDatabase,
    @Inject(PasswordHasherService) private readonly passwords: PasswordHasherService,
    @Inject(MailService) private readonly mail: MailService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  private ttlHours(): number {
    const value = Number(this.config.get<string>('TEMP_PASSWORD_TTL_HOURS') ?? 72);
    return Number.isFinite(value) && value >= 1 && value <= 24 * 14 ? value : 72;
  }

  async issue(
    userId: string,
    actorUserId: string | null,
    ip?: string,
  ): Promise<CredentialIssueResult> {
    this.mail.assertConfigured();
    const baseUrl = appBaseUrl(this.config);
    if (!baseUrl) {
      throw new ServiceUnavailableException('APP_BASE_URL تنظیم نشده است؛ نشانی ورود در ایمیل مشخص نیست.');
    }

    const found = await this.db.execute(sql`
      SELECT id, email, full_name, status FROM taali.users WHERE id = ${userId}::uuid
    `) as unknown as QueryRows<{ id: string; email: string | null; full_name: string; status: string }>;
    const user = found.rows[0];
    if (!user) throw new NotFoundException('Account not found');
    if (user.status !== 'active') throw new BadRequestException('حساب فعال نیست.');
    if (!user.email) throw new BadRequestException('برای این فرد ایمیل ثبت نشده است.');

    const email = user.email.trim().toLowerCase();
    const password = generateTemporaryPassword();
    const passwordHash = await this.passwords.hashPassword(password);
    const expiresAt = new Date(Date.now() + this.ttlHours() * 3_600_000);
    const outboxId = randomUUID();
    const ipAddress = auditIp(ip);

    await this.db.execute(sql`
      INSERT INTO taali.email_outbox (id, user_id, to_email, kind, status, attempts, created_by)
      VALUES (${outboxId}::uuid, ${userId}::uuid, ${email}, 'credentials', 'pending', 1,
              ${actorUserId}::uuid)
    `);

    const message = credentialsEmail({
      fullName: user.full_name,
      email,
      password,
      expiresAt,
      loginUrl: `${baseUrl}/login`,
    });

    try {
      await this.mail.send({ to: email, ...message });
    } catch (error) {
      const reason = (error instanceof MailDeliveryError ? error.message : 'delivery failed').slice(0, 200);
      await this.db.execute(sql`
        UPDATE taali.email_outbox SET status = 'failed', last_error = ${reason} WHERE id = ${outboxId}::uuid
      `);
      await this.audit('auth.credentials.email_failed', userId, actorUserId, ipAddress);
      throw new ServiceUnavailableException(
        'ارسال ایمیل انجام نشد؛ رمز قبلی کاربر تغییری نکرد. تنظیمات SMTP را بررسی و دوباره تلاش کنید.',
      );
    }

    await this.db.transaction(async (tx) => {
      await tx.execute(sql`
        INSERT INTO taali.user_auth_credentials (
          user_id, password_hash, must_change_password, temporary_password_expires_at,
          password_changed_at, created_at, updated_at
        )
        VALUES (${userId}::uuid, ${passwordHash}, true,
                ${expiresAt.toISOString()}::timestamptz, NULL, now(), now())
        ON CONFLICT (user_id) DO UPDATE SET
          password_hash = EXCLUDED.password_hash,
          must_change_password = true,
          temporary_password_expires_at = EXCLUDED.temporary_password_expires_at,
          password_changed_at = NULL,
          updated_at = now()
      `);
      // A re-issue invalidates every existing session and any open recovery token.
      await tx.execute(sql`
        UPDATE taali.auth_sessions SET revoked_at = COALESCE(revoked_at, now())
        WHERE user_id = ${userId}::uuid AND revoked_at IS NULL
      `);
      await tx.execute(sql`
        UPDATE taali.password_reset_tokens SET consumed_at = now()
        WHERE user_id = ${userId}::uuid AND consumed_at IS NULL
      `);
      await tx.execute(sql`
        UPDATE taali.email_outbox SET status = 'sent', sent_at = now() WHERE id = ${outboxId}::uuid
      `);
      await tx.execute(sql`
        INSERT INTO taali.audit_events (event_type, entity_type, entity_id, actor_user_id, ip_address, metadata)
        VALUES ('auth.credentials.issued', 'user', ${userId}::uuid, ${actorUserId}::uuid,
                ${ipAddress}::inet, ${JSON.stringify({ outboxId })}::jsonb)
      `);
    });

    return { emailStatus: 'sent', expiresAt, email };
  }

  private async audit(
    eventType: string,
    userId: string,
    actorUserId: string | null,
    ipAddress: string | null,
  ): Promise<void> {
    await this.db.execute(sql`
      INSERT INTO taali.audit_events (event_type, entity_type, entity_id, actor_user_id, ip_address)
      VALUES (${eventType}, 'user', ${userId}::uuid, ${actorUserId}::uuid, ${ipAddress}::inet)
    `).catch(() => undefined);
  }
}
