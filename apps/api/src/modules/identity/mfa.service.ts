import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import { PasswordHasherService } from './password-hasher.service';
import { decryptSecret, encryptSecret, parseMfaKey, sha256Hex } from './mfa-crypto';
import { base32Encode, otpauthUri, verifyTotp, base32Decode } from './totp';

interface QueryRows<T> { rows: T[] }

export const MFA_CHALLENGE_TTL_MINUTES = 5;
export const MFA_CHALLENGE_MAX_ATTEMPTS = 5;
const RECOVERY_CODE_COUNT = 10;
const ISSUER = 'Taali';

export function generateRecoveryCode(): string {
  const raw = base32Encode(randomBytes(7)).slice(0, 10).toLowerCase();
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}

export function normalizeRecoveryCode(input: string): string {
  return input.trim().toLowerCase().replace(/[\s-]/g, '');
}

@Injectable()
export class MfaService {
  constructor(
    @Inject(DATABASE) private readonly db: NodePgDatabase,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(PasswordHasherService) private readonly passwords: PasswordHasherService,
  ) {}

  private key(): Buffer {
    const key = parseMfaKey(this.config.get<string>('MFA_ENCRYPTION_KEY'));
    if (!key) {
      throw new ServiceUnavailableException('احراز دو مرحله‌ای روی این سرور پیکربندی نشده است.');
    }
    return key;
  }

  isAvailable(): boolean {
    return parseMfaKey(this.config.get<string>('MFA_ENCRYPTION_KEY')) !== null;
  }

  async isEnabled(userId: string): Promise<boolean> {
    const r = await this.db.execute(sql`
      SELECT 1 AS x FROM taali.user_totp WHERE user_id = ${userId}::uuid AND enabled_at IS NOT NULL
    `) as unknown as QueryRows<unknown>;
    return r.rows.length > 0;
  }

  async status(userId: string) {
    const enabled = await this.isEnabled(userId);
    const left = enabled
      ? await this.db.execute(sql`
          SELECT count(*)::int AS n FROM taali.user_totp_recovery_codes
          WHERE user_id = ${userId}::uuid AND used_at IS NULL
        `) as unknown as QueryRows<{ n: number }>
      : { rows: [{ n: 0 }] };
    return { available: this.isAvailable(), enabled, recoveryCodesLeft: left.rows[0]?.n ?? 0 };
  }

  async beginSetup(userId: string) {
    const key = this.key();
    if (await this.isEnabled(userId)) throw new ConflictException('احراز دو مرحله‌ای قبلاً فعال شده است.');
    const user = await this.db.execute(sql`
      SELECT email FROM taali.users WHERE id = ${userId}::uuid
    `) as unknown as QueryRows<{ email: string | null }>;
    const account = user.rows[0]?.email ?? userId;
    const secret = base32Encode(randomBytes(20));
    const encrypted = encryptSecret(key, secret);
    await this.db.execute(sql`
      INSERT INTO taali.user_totp (user_id, secret_enc, enabled_at, last_used_step)
      VALUES (${userId}::uuid, ${encrypted}, NULL, 0)
      ON CONFLICT (user_id) DO UPDATE
        SET secret_enc = EXCLUDED.secret_enc, last_used_step = 0, updated_at = now()
        WHERE taali.user_totp.enabled_at IS NULL
    `);
    return { secret, otpauthUri: otpauthUri(secret, account, ISSUER) };
  }

  async confirmSetup(userId: string, code: unknown): Promise<{ recoveryCodes: string[] }> {
    const key = this.key();
    const r = await this.db.execute(sql`
      SELECT secret_enc FROM taali.user_totp WHERE user_id = ${userId}::uuid AND enabled_at IS NULL
    `) as unknown as QueryRows<{ secret_enc: string }>;
    const row = r.rows[0];
    if (!row) throw new ConflictException('ابتدا راه‌اندازی را شروع کنید.');
    const step = typeof code === 'string'
      ? verifyTotp(base32Decode(decryptSecret(key, row.secret_enc)), code.trim())
      : null;
    if (step === null) throw new UnauthorizedException('کد واردشده نادرست است.');

    const codes = Array.from({ length: RECOVERY_CODE_COUNT }, generateRecoveryCode);
    await this.db.transaction(async (tx) => {
      const upd = await tx.execute(sql`
        UPDATE taali.user_totp SET enabled_at = now(), last_used_step = ${step}, updated_at = now()
        WHERE user_id = ${userId}::uuid AND enabled_at IS NULL RETURNING user_id
      `) as unknown as QueryRows<unknown>;
      if (!upd.rows.length) throw new ConflictException('احراز دو مرحله‌ای قبلاً فعال شده است.');
      await tx.execute(sql`DELETE FROM taali.user_totp_recovery_codes WHERE user_id = ${userId}::uuid`);
      for (const c of codes) {
        await tx.execute(sql`
          INSERT INTO taali.user_totp_recovery_codes (user_id, code_hash)
          VALUES (${userId}::uuid, ${sha256Hex(normalizeRecoveryCode(c))})
        `);
      }
      await tx.execute(sql`
        INSERT INTO taali.audit_events (event_type, entity_type, entity_id, actor_user_id)
        VALUES ('auth.mfa.enabled', 'user', ${userId}::uuid, ${userId}::uuid)
      `);
    });
    return { recoveryCodes: codes };
  }

  /** Verifies a TOTP code (single use per time step) or a one-time recovery code. */
  async verifyCode(userId: string, code: unknown): Promise<boolean> {
    if (typeof code !== 'string' || code.length === 0 || code.length > 32) return false;
    const key = this.key();
    const text = code.trim();
    if (/^\d{6}$/.test(text)) {
      const r = await this.db.execute(sql`
        SELECT secret_enc FROM taali.user_totp WHERE user_id = ${userId}::uuid AND enabled_at IS NOT NULL
      `) as unknown as QueryRows<{ secret_enc: string }>;
      const row = r.rows[0];
      if (!row) return false;
      const step = verifyTotp(base32Decode(decryptSecret(key, row.secret_enc)), text);
      if (step === null) return false;
      // Atomic replay guard: a time step can be consumed only once.
      const upd = await this.db.execute(sql`
        UPDATE taali.user_totp SET last_used_step = ${step}, updated_at = now()
        WHERE user_id = ${userId}::uuid AND last_used_step < ${step} RETURNING user_id
      `) as unknown as QueryRows<unknown>;
      return upd.rows.length > 0;
    }
    const normalized = normalizeRecoveryCode(text);
    if (!/^[a-z2-7]{10}$/.test(normalized)) return false;
    const upd = await this.db.execute(sql`
      UPDATE taali.user_totp_recovery_codes SET used_at = now()
      WHERE user_id = ${userId}::uuid AND code_hash = ${sha256Hex(normalized)} AND used_at IS NULL
      RETURNING id
    `) as unknown as QueryRows<unknown>;
    return upd.rows.length > 0;
  }

  async disable(userId: string, password: unknown, code: unknown): Promise<void> {
    if (typeof password !== 'string' || password.length === 0 || password.length > 1024) {
      throw new UnauthorizedException('رمز عبور یا کد نادرست است.');
    }
    const cred = await this.db.execute(sql`
      SELECT password_hash FROM taali.user_auth_credentials WHERE user_id = ${userId}::uuid
    `) as unknown as QueryRows<{ password_hash: string }>;
    const hash = cred.rows[0]?.password_hash;
    const passwordOk = hash ? await this.passwords.verifyPassword(password, hash) : false;
    const codeOk = passwordOk ? await this.verifyCode(userId, code) : false;
    if (!passwordOk || !codeOk) throw new UnauthorizedException('رمز عبور یا کد نادرست است.');
    await this.removeFor(userId, userId);
  }

  /** Operator/admin reset (lost device). Also used by the CLI. */
  async removeFor(userId: string, actorUserId: string | null): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`DELETE FROM taali.user_totp WHERE user_id = ${userId}::uuid`);
      await tx.execute(sql`DELETE FROM taali.user_totp_recovery_codes WHERE user_id = ${userId}::uuid`);
      await tx.execute(sql`
        INSERT INTO taali.audit_events (event_type, entity_type, entity_id, actor_user_id)
        VALUES ('auth.mfa.disabled', 'user', ${userId}::uuid, ${actorUserId}::uuid)
      `);
    });
  }

  async createChallenge(userId: string): Promise<{ token: string; expiresAt: Date }> {
    const token = randomBytes(32).toString('base64url');
    const r = await this.db.execute(sql`
      INSERT INTO taali.mfa_login_challenges (token_hash, user_id, expires_at)
      VALUES (${sha256Hex(token)}, ${userId}::uuid, now() + (${MFA_CHALLENGE_TTL_MINUTES} * interval '1 minute'))
      RETURNING expires_at AS "expiresAt"
    `) as unknown as QueryRows<{ expiresAt: Date | string }>;
    return { token, expiresAt: new Date(r.rows[0]?.expiresAt as string) };
  }

  async peekChallenge(token: unknown): Promise<{ userId: string; email: string | null }> {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      throw new UnauthorizedException('نشست ورود نامعتبر است.');
    }
    const r = await this.db.execute(sql`
      SELECT c.user_id AS "userId", u.email
      FROM taali.mfa_login_challenges c JOIN taali.users u ON u.id = c.user_id
      WHERE c.token_hash = ${sha256Hex(token)} AND c.consumed_at IS NULL
        AND c.expires_at > now() AND c.attempts < ${MFA_CHALLENGE_MAX_ATTEMPTS}
    `) as unknown as QueryRows<{ userId: string; email: string | null }>;
    const row = r.rows[0];
    if (!row) throw new UnauthorizedException('نشست ورود نامعتبر یا منقضی است.');
    return row;
  }

  /** Counts the attempt first, then verifies; a challenge works at most once. */
  async completeChallenge(token: unknown, code: unknown): Promise<string> {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      throw new UnauthorizedException('نشست ورود نامعتبر است.');
    }
    const hash = sha256Hex(token);
    const counted = await this.db.execute(sql`
      UPDATE taali.mfa_login_challenges SET attempts = attempts + 1
      WHERE token_hash = ${hash} AND consumed_at IS NULL AND expires_at > now()
        AND attempts < ${MFA_CHALLENGE_MAX_ATTEMPTS}
      RETURNING user_id AS "userId"
    `) as unknown as QueryRows<{ userId: string }>;
    const userId = counted.rows[0]?.userId;
    if (!userId) throw new UnauthorizedException('نشست ورود نامعتبر یا منقضی است.');
    if (!(await this.verifyCode(userId, code))) throw new UnauthorizedException('کد واردشده نادرست است.');
    const used = await this.db.execute(sql`
      UPDATE taali.mfa_login_challenges SET consumed_at = now()
      WHERE token_hash = ${hash} AND consumed_at IS NULL RETURNING id
    `) as unknown as QueryRows<unknown>;
    if (!used.rows.length) throw new UnauthorizedException('نشست ورود نامعتبر یا منقضی است.');
    return userId;
  }
}
