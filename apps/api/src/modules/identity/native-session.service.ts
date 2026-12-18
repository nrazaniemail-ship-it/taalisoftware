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

    // Validate the session and update last_used_at atomically.
    const result = await this.db.execute(sql`
      UPDATE taali.auth_sessions AS s
      SET last_used_at = now()
      FROM taali.users AS u
      WHERE s.user_id = u.id
        AND s.token_hash = ${tokenHash}
        AND s.revoked_at IS NULL
        AND s.expires_at > now()
        AND u.status = 'active'
      RETURNING
        s.id,
        s.user_id,
        s.family_id,
        s.session_type,
        s.expires_at
    `) as unknown as QueryRows<{
      id: string;
      user_id: string;
      family_id: string;
      session_type: NativeSessionType;
      expires_at: Date | string;
    }>;

    const row = result.rows[0];

    if (!row) {
      throw new UnauthorizedException('Invalid session');
    }

    return {
      sessionId: row.id,
      userId: row.user_id,
      familyId: row.family_id,
      sessionType: row.session_type,
      expiresAt: asDate(row.expires_at),
    };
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
