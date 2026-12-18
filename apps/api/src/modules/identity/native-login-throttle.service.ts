import { createHmac } from 'node:crypto';
import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';

const WINDOW_MINUTES = 15;
const MAX_FAILURES = 8;
const LOCK_MINUTES = 15;

@Injectable()
export class NativeLoginThrottleService {
  constructor(
    @Inject(DATABASE) private readonly db: NodePgDatabase,
    private readonly config: ConfigService,
  ) {}

  private hashes(email: string, ip: string): string[] {
    const secret = this.config.get<string>('NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET');
    if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
      throw new ServiceUnavailableException(
        'Native authentication is not enabled until its server-side rate-limit key is configured',
      );
    }
    return [...new Set([
      createHmac('sha256', secret).update(`email:${email.trim().toLowerCase()}`).digest('hex'),
      createHmac('sha256', secret).update(`ip:${ip || 'unknown'}`).digest('hex'),
    ])];
  }

  async assertAllowed(email: string, ip: string): Promise<void> {
    const hashes = this.hashes(email, ip);
    await this.db.transaction(async (tx) => {
      for (const identifierHash of hashes) {
        const result = await tx.execute(sql`
          SELECT locked_until
          FROM taali.auth_login_throttles
          WHERE identifier_hash = ${identifierHash}
          FOR UPDATE
        `) as unknown as { rows: Array<{ locked_until: Date | string | null }> };
        const lockedUntil = result.rows[0]?.locked_until;
        if (lockedUntil && new Date(lockedUntil).getTime() > Date.now()) {
          throw new HttpException('Too many login attempts. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
        }
      }
    });
  }

  async recordFailure(email: string, ip: string): Promise<void> {
    const hashes = this.hashes(email, ip);
    await this.db.transaction(async (tx) => {
      for (const identifierHash of hashes) {
        await tx.execute(sql`
          INSERT INTO taali.auth_login_throttles (
            identifier_hash, failed_attempts, window_started_at, locked_until, updated_at
          )
          VALUES (
            ${identifierHash}, 1, now(),
            CASE WHEN 1 >= ${MAX_FAILURES}
              THEN now() + (${LOCK_MINUTES} * interval '1 minute')
              ELSE NULL END,
            now()
          )
          ON CONFLICT (identifier_hash) DO UPDATE SET
            failed_attempts = CASE
              WHEN taali.auth_login_throttles.window_started_at
                <= now() - (${WINDOW_MINUTES} * interval '1 minute')
              THEN 1
              ELSE taali.auth_login_throttles.failed_attempts + 1
            END,
            window_started_at = CASE
              WHEN taali.auth_login_throttles.window_started_at
                <= now() - (${WINDOW_MINUTES} * interval '1 minute')
              THEN now()
              ELSE taali.auth_login_throttles.window_started_at
            END,
            locked_until = CASE
              WHEN taali.auth_login_throttles.window_started_at
                <= now() - (${WINDOW_MINUTES} * interval '1 minute')
              THEN NULL
              WHEN taali.auth_login_throttles.failed_attempts + 1 >= ${MAX_FAILURES}
              THEN now() + (${LOCK_MINUTES} * interval '1 minute')
              ELSE taali.auth_login_throttles.locked_until
            END,
            updated_at = now()
        `);
      }
    });
  }

  async clear(email: string, ip: string): Promise<void> {
    const hashes = this.hashes(email, ip);
    await this.db.execute(sql`
      DELETE FROM taali.auth_login_throttles
      WHERE identifier_hash IN (${sql.join(hashes.map((hash) => sql`${hash}`), sql`, `)})
    `);
  }
}
