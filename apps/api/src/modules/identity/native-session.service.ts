import { randomUUID } from 'node:crypto';
import {
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';

import { DATABASE } from '../../infrastructure/database/database.module';
import {
  generateSessionToken,
  hashSessionToken,
} from './native-session-token';

export type NativeSessionType = 'standard' | 'password_change';

export interface NativeSessionResult {
  sessionId: string;
  familyId: string;
  token: string;
  sessionType: NativeSessionType;
  expiresAt: Date;
}

export interface ValidatedNativeSession {
  sessionId: string;
  userId: string;
  familyId: string;
  sessionType: NativeSessionType;
  expiresAt: Date;
}

interface QueryRows<T> {
  rows: T[];
}

interface SessionRow {
  id: string;
  user_id: string;
  family_id: string;
  session_type: NativeSessionType;
  expires_at: Date | string;
  is_unexpired: boolean;
  revoked_at: Date | string | null;
  replaced_by_session_id: string | null;
  status: string;
}

type RotationOutcome =
  | { kind: 'invalid' }
  | { kind: 'reused' }
  | {
      kind: 'rotated';
      sessionId: string;
      familyId: string;
      token: string;
      sessionType: NativeSessionType;
      expiresAt: Date;
    };

const STANDARD_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const PASSWORD_CHANGE_SESSION_TTL_MS = 10 * 60 * 1000;

const MAX_USER_AGENT_LENGTH = 500;
const MAX_TOKEN_LENGTH = 256;

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function ttlFor(type: NativeSessionType): number {
  return type === 'password_change'
    ? PASSWORD_CHANGE_SESSION_TTL_MS
    : STANDARD_SESSION_TTL_MS;
}

@Injectable()
export class NativeSessionService {
  constructor(
    @Inject(DATABASE)
    private readonly db: NodePgDatabase,
  ) {}

  private normalizeUserAgent(userAgent?: string): string | null {
    if (!userAgent) return null;
    return userAgent.slice(0, MAX_USER_AGENT_LENGTH);
  }

  async createSession(
    userId: string,
    sessionType: NativeSessionType = 'standard',
    userAgent?: string,
  ): Promise<NativeSessionResult> {
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const familyId = randomUUID();
    const ttlMs = ttlFor(sessionType);
    const normalizedUserAgent = this.normalizeUserAgent(userAgent);

    const result = await this.db.execute(sql`
      INSERT INTO taali.auth_sessions (
        user_id,
        token_hash,
        family_id,
        session_type,
        expires_at,
        user_agent
      )
      SELECT
        u.id,
        ${tokenHash},
        ${familyId}::uuid,
        ${sessionType},
        now() + (${ttlMs}::double precision * interval '1 millisecond'),
        ${normalizedUserAgent}
      FROM taali.users u
      WHERE u.id = ${userId}::uuid
        AND u.status = 'active'
      RETURNING id, expires_at
    `) as unknown as QueryRows<{
      id: string;
      expires_at: Date | string;
    }>;

    const row = result.rows[0];

    if (!row) {
      throw new UnauthorizedException('Unable to create session');
    }

    return {
      sessionId: row.id,
      familyId,
      token,
      sessionType,
      expiresAt: asDate(row.expires_at),
    };
  }

  async validateSession(
    token: string,
  ): Promise<ValidatedNativeSession> {
    if (!token || token.length > MAX_TOKEN_LENGTH) {
      throw new UnauthorizedException('Invalid session');
    }

    const tokenHash = hashSessionToken(token);

    // Lock the presented session before deciding whether it is active or a
    // rotated-token replay. This serializes Guard validation with rotation.
    const outcome = await this.db.transaction(async (tx) => {
      const selected = await tx.execute(sql`
        SELECT
          s.id,
          s.user_id,
          s.family_id,
          s.session_type,
          s.expires_at,
          (s.expires_at > now()) AS is_unexpired,
          s.revoked_at,
          s.replaced_by_session_id,
          u.status
        FROM taali.auth_sessions AS s
        INNER JOIN taali.users AS u ON u.id = s.user_id
        WHERE s.token_hash = ${tokenHash}
        FOR UPDATE OF s
      `) as unknown as QueryRows<{
        id: string;
        user_id: string;
        family_id: string;
        session_type: NativeSessionType;
        expires_at: Date | string;
        is_unexpired: boolean;
        revoked_at: Date | string | null;
        replaced_by_session_id: string | null;
        status: string;
      }>;

      const current = selected.rows[0];
      if (!current) return { kind: 'invalid' as const };

      // A token with a replacement link is proof of reuse, even though its
      // revoked_at is set as part of normal rotation. Revoke its entire family
      // in this transaction before rejecting the HTTP request.
      if (current.replaced_by_session_id !== null) {
        await tx.execute(sql`
          UPDATE taali.auth_sessions
          SET revoked_at = COALESCE(revoked_at, now())
          WHERE family_id = ${current.family_id}::uuid
            AND revoked_at IS NULL
        `);
        return { kind: 'reused' as const };
      }

      if (
        current.revoked_at !== null ||
        !current.is_unexpired ||
        current.status !== 'active'
      ) {
        return { kind: 'invalid' as const };
      }

      const touched = await tx.execute(sql`
        UPDATE taali.auth_sessions
        SET last_used_at = now()
        WHERE id = ${current.id}::uuid
          AND revoked_at IS NULL
          AND expires_at > now()
        RETURNING id
      `) as unknown as QueryRows<{ id: string }>;

      if (!touched.rows[0]) return { kind: 'invalid' as const };

      return {
        kind: 'valid' as const,
        session: {
          sessionId: current.id,
          userId: current.user_id,
          familyId: current.family_id,
          sessionType: current.session_type,
          expiresAt: asDate(current.expires_at),
        },
      };
    });

    if (outcome.kind !== 'valid') {
      throw new UnauthorizedException('Invalid session');
    }

    return outcome.session;
  }

  async touchSession(token: string): Promise<boolean> {
    if (!token || token.length > MAX_TOKEN_LENGTH) {
      return false;
    }

    const tokenHash = hashSessionToken(token);

    const result = await this.db.execute(sql`
      UPDATE taali.auth_sessions AS s
      SET last_used_at = now()
      FROM taali.users AS u
      WHERE s.user_id = u.id
        AND s.token_hash = ${tokenHash}
        AND s.revoked_at IS NULL
        AND s.expires_at > now()
        AND u.status = 'active'
      RETURNING s.id
    `) as unknown as QueryRows<{ id: string }>;

    return result.rows.length > 0;
  }

  async rotateSession(
    token: string,
    userAgent?: string,
  ): Promise<NativeSessionResult> {
    if (!token || token.length > MAX_TOKEN_LENGTH) {
      throw new UnauthorizedException('Invalid session');
    }

    const tokenHash = hashSessionToken(token);
    const normalizedUserAgent = this.normalizeUserAgent(userAgent);

    const outcome: RotationOutcome = await this.db.transaction(
      async (tx): Promise<RotationOutcome> => {
        const selected = await tx.execute(sql`
          SELECT
            s.id,
            s.user_id,
            s.family_id,
            s.session_type,
            s.expires_at,
            (s.expires_at > now()) AS is_unexpired,
            s.revoked_at,
            s.replaced_by_session_id,
            u.status
          FROM taali.auth_sessions AS s
          INNER JOIN taali.users AS u ON u.id = s.user_id
          WHERE s.token_hash = ${tokenHash}
          FOR UPDATE OF s
        `) as unknown as QueryRows<SessionRow>;

        const current = selected.rows[0];

        if (!current) {
          return { kind: 'invalid' };
        }

        // Temporary password-change sessions must never be rotated or extended.
        if (current.session_type === 'password_change') {
          return { kind: 'invalid' };
        }

        // Reuse of a rotated token revokes every still-active session
        // in the family. Return normally so the transaction commits.
        if (current.replaced_by_session_id !== null) {
          await tx.execute(sql`
            UPDATE taali.auth_sessions
            SET revoked_at = COALESCE(revoked_at, now())
            WHERE family_id = ${current.family_id}::uuid
              AND revoked_at IS NULL
          `);

          return { kind: 'reused' };
        }

        if (
          current.revoked_at !== null ||
          !current.is_unexpired ||
          current.status !== 'active'
        ) {
          return { kind: 'invalid' };
        }

        const nextToken = generateSessionToken();
        const nextHash = hashSessionToken(nextToken);
        const nextTtlMs = ttlFor(current.session_type);

        const inserted = await tx.execute(sql`
          INSERT INTO taali.auth_sessions (
            user_id,
            token_hash,
            family_id,
            session_type,
            expires_at,
            user_agent
          )
          VALUES (
            ${current.user_id}::uuid,
            ${nextHash},
            ${current.family_id}::uuid,
            ${current.session_type},
            now() + (${nextTtlMs}::double precision * interval '1 millisecond'),
            ${normalizedUserAgent}
          )
          RETURNING id, expires_at
        `) as unknown as QueryRows<{
          id: string;
          expires_at: Date | string;
        }>;

        const replacement = inserted.rows[0];

        if (!replacement) {
          throw new Error('Session rotation insert failed');
        }

        const updated = await tx.execute(sql`
          UPDATE taali.auth_sessions
          SET
            revoked_at = now(),
            replaced_by_session_id = ${replacement.id}::uuid,
            last_used_at = now()
          WHERE id = ${current.id}::uuid
            AND revoked_at IS NULL
          RETURNING id
        `) as unknown as QueryRows<{ id: string }>;

        if (!updated.rows[0]) {
          throw new Error('Original session could not be revoked');
        }

        return {
          kind: 'rotated',
          sessionId: replacement.id,
          familyId: current.family_id,
          token: nextToken,
          sessionType: current.session_type,
          expiresAt: asDate(replacement.expires_at),
        };
      },
    );

    if (outcome.kind !== 'rotated') {
      throw new UnauthorizedException('Invalid session');
    }

    return {
      sessionId: outcome.sessionId,
      familyId: outcome.familyId,
      token: outcome.token,
      sessionType: outcome.sessionType,
      expiresAt: outcome.expiresAt,
    };
  }

  async completePasswordChange(
    sessionId: string,
    userId: string,
    expectedPasswordHash: string,
    newPasswordHash: string,
    userAgent?: string,
  ): Promise<NativeSessionResult> {
    const normalizedUserAgent = this.normalizeUserAgent(userAgent);

    // Generate the replacement credential before acquiring database locks.
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const familyId = randomUUID();

    const result = await this.db.transaction(async (tx) => {
      const selected = await tx.execute(sql`
        SELECT
          s.id,
          s.user_id,
          s.session_type,
          s.revoked_at,
          (s.expires_at > now()) AS is_unexpired,
          u.status,
          c.must_change_password,
          (c.temporary_password_expires_at > now())
            AS temporary_password_valid,
          (c.password_hash = ${expectedPasswordHash})
            AS credential_unchanged
        FROM taali.auth_sessions AS s
        INNER JOIN taali.users AS u ON u.id = s.user_id
        INNER JOIN taali.user_auth_credentials AS c ON c.user_id = u.id
        WHERE s.id = ${sessionId}::uuid
          AND s.user_id = ${userId}::uuid
        FOR UPDATE OF s, c, u
      `) as unknown as QueryRows<{
        id: string;
        user_id: string;
        session_type: NativeSessionType;
        revoked_at: Date | string | null;
        is_unexpired: boolean;
        status: string;
        must_change_password: boolean;
        temporary_password_valid: boolean;
        credential_unchanged: boolean;
      }>;

      const current = selected.rows[0];

      if (
        !current ||
        current.session_type !== 'password_change' ||
        current.revoked_at !== null ||
        !current.is_unexpired ||
        current.status !== 'active' ||
        !current.must_change_password ||
        !current.temporary_password_valid ||
        !current.credential_unchanged
      ) {
        throw new UnauthorizedException('Invalid password-change session');
      }

      const credentialUpdate = await tx.execute(sql`
        UPDATE taali.user_auth_credentials
        SET
          password_hash = ${newPasswordHash},
          must_change_password = false,
          temporary_password_expires_at = NULL,
          password_changed_at = now(),
          updated_at = now()
        WHERE user_id = ${userId}::uuid
          AND password_hash = ${expectedPasswordHash}
          AND must_change_password = true
          AND temporary_password_expires_at > now()
        RETURNING user_id
      `) as unknown as QueryRows<{ user_id: string }>;

      if (!credentialUpdate.rows[0]) {
        throw new UnauthorizedException('Unable to change password');
      }

      // Revoke all outstanding temporary sessions, including the current one.
      await tx.execute(sql`
        UPDATE taali.auth_sessions
        SET revoked_at = COALESCE(revoked_at, now())
        WHERE user_id = ${userId}::uuid
          AND session_type = 'password_change'
          AND revoked_at IS NULL
      `);

      // A fresh family prevents replay of a temporary token from revoking
      // the newly issued standard session.
      const inserted = await tx.execute(sql`
        INSERT INTO taali.auth_sessions (
          user_id,
          token_hash,
          family_id,
          session_type,
          expires_at,
          user_agent
        )
        SELECT
          u.id,
          ${tokenHash},
          ${familyId}::uuid,
          'standard',
          now() + (${STANDARD_SESSION_TTL_MS}::double precision
            * interval '1 millisecond'),
          ${normalizedUserAgent}
        FROM taali.users AS u
        WHERE u.id = ${userId}::uuid
          AND u.status = 'active'
        RETURNING id, expires_at
      `) as unknown as QueryRows<{
        id: string;
        expires_at: Date | string;
      }>;

      const session = inserted.rows[0];

      if (!session) {
        throw new UnauthorizedException('Unable to create standard session');
      }

      return {
        sessionId: session.id,
        expiresAt: asDate(session.expires_at),
      };
    });

    return {
      sessionId: result.sessionId,
      familyId,
      token,
      sessionType: 'standard',
      expiresAt: result.expiresAt,
    };
  }

  async revokeSession(token: string): Promise<void> {
    if (!token || token.length > MAX_TOKEN_LENGTH) {
      return;
    }

    const tokenHash = hashSessionToken(token);

    await this.db.execute(sql`
      UPDATE taali.auth_sessions
      SET revoked_at = COALESCE(revoked_at, now())
      WHERE token_hash = ${tokenHash}
        AND revoked_at IS NULL
    `);
  }

  async revokeFamily(familyId: string): Promise<void> {
    await this.db.execute(sql`
      UPDATE taali.auth_sessions
      SET revoked_at = COALESCE(revoked_at, now())
      WHERE family_id = ${familyId}::uuid
        AND revoked_at IS NULL
    `);
  }
}
