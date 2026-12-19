import {
  ConflictException, Inject, Injectable, ServiceUnavailableException, UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import { isStrongBootstrapSecret, matchesBootstrapSecret } from './owner-bootstrap.security';
import { CredentialIssuerService } from './credential-issuer.service';

const DEFAULT_OWNER_USERNAME = 'n.razaniemail@gmail.com';
const OWNER_ROLE_CODE = 'nejat_admin';

type QueryRows<T> = { rows: T[] };

@Injectable()
export class OwnerBootstrapService {
  constructor(
    @Inject(DATABASE) private readonly db: NodePgDatabase,
    private readonly config: ConfigService,
    private readonly credentials: CredentialIssuerService,
  ) {}

  private assertRecoverySecret(suppliedSecret: string | undefined): void {
    if (this.config.get<string>('OWNER_BOOTSTRAP_ENABLED') !== 'true') {
      throw new ServiceUnavailableException('Owner recovery is not enabled');
    }
    const expectedSecret = this.config.get<string>('OWNER_BOOTSTRAP_SECRET');
    if (!isStrongBootstrapSecret(expectedSecret)) {
      throw new ServiceUnavailableException('Owner recovery is not configured securely');
    }
    if (!matchesBootstrapSecret(expectedSecret, suppliedSecret)) {
      throw new UnauthorizedException('Invalid recovery credential');
    }
  }

  /**
   * Emails a fresh random temporary password to the registered primary owner so the
   * owner can sign in with the native login and be forced to choose a personal password.
   */
  async issueOwnerCredentials(suppliedSecret: string | undefined, ip?: string): Promise<{ emailStatus: 'sent'; expiresAt: Date }> {
    this.assertRecoverySecret(suppliedSecret);
    const owner = await this.db.execute(sql`
      SELECT user_id FROM taali.platform_owner WHERE singleton = 1
    `) as QueryRows<{ user_id: string }>;
    const row = owner.rows[0];
    if (!row) throw new ConflictException('Primary owner is not registered yet; run owner bootstrap first');
    const result = await this.credentials.issue(row.user_id, null, ip);
    return { emailStatus: result.emailStatus, expiresAt: result.expiresAt };
  }

  async bootstrap(suppliedSecret: string | undefined): Promise<{ userId: string; username: string; role: string }> {
    if (this.config.get<string>('OWNER_BOOTSTRAP_ENABLED') !== 'true') {
      throw new ServiceUnavailableException('Owner recovery is not enabled');
    }
    const expectedSecret = this.config.get<string>('OWNER_BOOTSTRAP_SECRET');
    if (!isStrongBootstrapSecret(expectedSecret)) {
      throw new ServiceUnavailableException('Owner recovery is not configured securely');
    }
    if (!matchesBootstrapSecret(expectedSecret, suppliedSecret)) {
      throw new UnauthorizedException('Invalid recovery credential');
    }

    const username = (this.config.get<string>('OWNER_BOOTSTRAP_USERNAME') ?? DEFAULT_OWNER_USERNAME).trim().toLowerCase();
    const fullName = this.config.get<string>('OWNER_BOOTSTRAP_FULL_NAME')?.trim() || 'مالک نرم‌افزار نجات';
    if (!/^[a-z0-9._@+-]{3,32}$/.test(username) || fullName.length > 200) {
      throw new ServiceUnavailableException('Owner recovery configuration is invalid');
    }

    try {
      return await this.db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('nejat:primary-owner-bootstrap'))`);

        const registered = await tx.execute(sql`SELECT user_id FROM taali.platform_owner WHERE singleton = 1 FOR UPDATE`) as QueryRows<{ user_id: string }>;
        if (registered.rows.length) {
          throw new ConflictException('Primary owner is already registered');
        }

        const matching = await tx.execute(sql`
          SELECT id, external_subject, username, email, full_name, status
          FROM taali.users
          WHERE lower(username) = ${username} OR lower(email) = ${username}
          FOR UPDATE
        `) as QueryRows<{
          id: string; external_subject: string | null; username: string | null;
          email: string | null; full_name: string; status: string;
        }>;

        if (matching.rows.length > 1) {
          throw new ConflictException('Owner identity is ambiguous; manual reconciliation is required');
        }

        let userId: string;
        const existing = matching.rows[0];
        if (existing) {
          if (existing.status !== 'active' || existing.external_subject
              || (existing.username && existing.username.toLowerCase() !== username)
              || (existing.email && existing.email.toLowerCase() !== username)) {
            throw new ConflictException('Existing account cannot be safely promoted to primary owner');
          }
          const updated = await tx.execute(sql`
            UPDATE taali.users
            SET username = ${username}, email = ${username}, updated_at = now()
            WHERE id = ${existing.id}
            RETURNING id
          `) as QueryRows<{ id: string }>;
          const row = updated.rows[0];
          if (!row) throw new ServiceUnavailableException('Owner account could not be prepared');
          userId = row.id;
        } else {
          const inserted = await tx.execute(sql`
            INSERT INTO taali.users (id, username, email, full_name, status)
            VALUES (gen_random_uuid(), ${username}, ${username}, ${fullName}, 'active')
            RETURNING id
          `) as QueryRows<{ id: string }>;
          const row = inserted.rows[0];
          if (!row) throw new ServiceUnavailableException('Owner account could not be created');
          userId = row.id;
        }

        const role = await tx.execute(sql`SELECT id FROM taali.roles WHERE code = ${OWNER_ROLE_CODE} LIMIT 1`) as QueryRows<{ id: string }>;
        const roleRow = role.rows[0];
        if (!roleRow) throw new ServiceUnavailableException('Owner role is unavailable; apply the approved identity baseline first');

        await tx.execute(sql`
          INSERT INTO taali.platform_role_assignments
            (id, user_id, role_id, scope_type, scope_id, granted_by, granted_at)
          VALUES (gen_random_uuid(), ${userId}, ${roleRow.id}, 'center', NULL, NULL, now())
          ON CONFLICT DO NOTHING
        `);
        await tx.execute(sql`
          INSERT INTO taali.platform_owner (singleton, user_id, created_at)
          VALUES (1, ${userId}, now())
        `);

        return { userId, username, role: OWNER_ROLE_CODE };
      });
    } catch (error) {
      if (error instanceof ConflictException || error instanceof UnauthorizedException
          || error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException('Owner recovery could not be completed; check schema readiness');
    }
  }
}
