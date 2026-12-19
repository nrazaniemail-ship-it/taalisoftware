import {
  BadRequestException, ConflictException, Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import { generateDirectoryCode } from '../directory/directory.service';
import { CreateOrgUserInput, UpdateOrgUserInput } from './org-users-input';

interface QueryRows<T> { rows: T[] }

export interface OrgUserRow {
  userId: string;
  directoryCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  roles: string[];
  credentialStatus: 'none' | 'temporary' | 'expired' | 'active';
  lastCredentialEmail: 'sent' | 'failed' | 'pending' | null;
}

function isUniqueViolation(error: unknown, hint?: string): boolean {
  const e = error as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
  const code = e?.code ?? e?.cause?.code;
  const constraint = e?.constraint ?? e?.cause?.constraint ?? '';
  return code === '23505' && (!hint || constraint.includes(hint));
}

/** Every query is bound to one organization id supplied by TenantGuard, never by the request body. */
@Injectable()
export class OrgUsersService {
  constructor(@Inject(DATABASE) private readonly db: NodePgDatabase) {}

  private selectRows(orgId: string) {
    return sql`
      SELECT
        u.id AS "userId", p.directory_code AS "directoryCode", u.full_name AS "fullName",
        u.email, u.phone, (u.status = 'active' AND m.status = 'active') AS "isActive",
        COALESCE((SELECT array_agg(r.code ORDER BY r.code)
           FROM taali.membership_roles mr INNER JOIN taali.roles r ON r.id = mr.role_id
           WHERE mr.membership_id = m.id), ARRAY[]::varchar[]) AS roles,
        CASE
          WHEN c.user_id IS NULL THEN 'none'
          WHEN c.must_change_password AND c.temporary_password_expires_at > now() THEN 'temporary'
          WHEN c.must_change_password THEN 'expired'
          ELSE 'active'
        END AS "credentialStatus",
        (SELECT o.status FROM taali.email_outbox o
           WHERE o.user_id = u.id AND o.kind = 'credentials'
           ORDER BY o.created_at DESC LIMIT 1) AS "lastCredentialEmail"
      FROM taali.organization_memberships m
      INNER JOIN taali.users u ON u.id = m.user_id
      INNER JOIN taali.directory_profiles p ON p.user_id = u.id AND p.directory_type = 'organization_contact'
      LEFT JOIN taali.user_auth_credentials c ON c.user_id = u.id
      WHERE m.organization_id = ${orgId}::uuid
    `;
  }

  async list(orgId: string): Promise<OrgUserRow[]> {
    const result = await this.db.execute(sql`${this.selectRows(orgId)} ORDER BY u.full_name`) as unknown as QueryRows<OrgUserRow>;
    return result.rows;
  }

  /** Throws unless the user is an organization-portal user of exactly this organization. */
  async get(orgId: string, userId: string): Promise<OrgUserRow> {
    const result = await this.db.execute(sql`${this.selectRows(orgId)} AND u.id = ${userId}::uuid`) as unknown as QueryRows<OrgUserRow>;
    const row = result.rows[0];
    if (!row) throw new NotFoundException('کاربر در این سازمان یافت نشد.');
    return row;
  }

  async create(orgId: string, input: CreateOrgUserInput, actorUserId: string): Promise<OrgUserRow> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = generateDirectoryCode();
      try {
        const userId = await this.db.transaction(async (tx) => {
          const user = await tx.execute(sql`
            INSERT INTO taali.users (id, email, phone, full_name, status)
            VALUES (gen_random_uuid(), ${input.email}, ${input.phone}, ${input.fullName}, 'active')
            RETURNING id
          `) as unknown as QueryRows<{ id: string }>;
          const id = user.rows[0]?.id;
          if (!id) throw new BadRequestException('ایجاد کاربر انجام نشد.');
          await tx.execute(sql`
            INSERT INTO taali.directory_profiles (
              id, user_id, directory_code, directory_type, phone, specialties,
              qualification_status, is_active, created_by)
            VALUES (gen_random_uuid(), ${id}::uuid, ${code}, 'organization_contact', ${input.phone},
                    ARRAY[]::text[], 'pending', true, ${actorUserId}::uuid)
          `);
          const membership = await tx.execute(sql`
            INSERT INTO taali.organization_memberships (id, organization_id, user_id, status, joined_at)
            VALUES (gen_random_uuid(), ${orgId}::uuid, ${id}::uuid, 'active', now())
            RETURNING id
          `) as unknown as QueryRows<{ id: string }>;
          const membershipId = membership.rows[0]?.id as string;
          const granted = await tx.execute(sql`
            INSERT INTO taali.membership_roles (membership_id, organization_id, user_id, role_id, granted_by)
            SELECT ${membershipId}::uuid, ${orgId}::uuid, ${id}::uuid, r.id, ${actorUserId}::uuid
            FROM taali.roles r WHERE r.code = ${input.roleCode}
            RETURNING role_id
          `) as unknown as QueryRows<{ role_id: string }>;
          if (!granted.rows[0]) throw new BadRequestException('نقش در سامانه تعریف نشده است.');
          await tx.execute(sql`
            INSERT INTO taali.audit_events (organization_id, event_type, entity_type, entity_id, actor_user_id, metadata)
            VALUES (${orgId}::uuid, 'org.user.created', 'user', ${id}::uuid, ${actorUserId}::uuid,
                    ${JSON.stringify({ roleCode: input.roleCode })}::jsonb)
          `);
          return id;
        });
        return await this.get(orgId, userId);
      } catch (error) {
        if (isUniqueViolation(error, 'directory_code')) continue;
        if (isUniqueViolation(error)) throw new ConflictException('این ایمیل قبلاً در سامانه ثبت شده است.');
        throw error;
      }
    }
    throw new ConflictException('تولید شناسه کاربر انجام نشد؛ دوباره تلاش کنید.');
  }

  async update(orgId: string, userId: string, patch: UpdateOrgUserInput, actorUserId: string): Promise<OrgUserRow> {
    const current = await this.get(orgId, userId);
    if (userId === actorUserId) {
      if (patch.isActive === false) throw new BadRequestException('امکان غیرفعال کردن حساب خودتان وجود ندارد.');
      if (patch.roleCode !== undefined && patch.roleCode !== 'organization_excellence_officer') {
        throw new BadRequestException('امکان گرفتن نقش مدیریتی از خودتان وجود ندارد.');
      }
    }
    const emailChanged = patch.email !== undefined && patch.email !== (current.email ?? '').toLowerCase();
    try {
      await this.db.transaction(async (tx) => {
        const userSets = [
          patch.fullName !== undefined ? sql`full_name = ${patch.fullName}` : null,
          patch.phone !== undefined ? sql`phone = ${patch.phone}` : null,
          emailChanged ? sql`email = ${patch.email}` : null,
        ].filter((part): part is ReturnType<typeof sql> => part !== null);
        if (userSets.length) {
          await tx.execute(sql`
            UPDATE taali.users SET ${sql.join(userSets, sql`, `)}, updated_at = now()
            WHERE id = ${userId}::uuid
          `);
        }
        if (patch.phone !== undefined) {
          await tx.execute(sql`UPDATE taali.directory_profiles SET phone = ${patch.phone}, updated_at = now() WHERE user_id = ${userId}::uuid`);
        }
        if (patch.isActive !== undefined) {
          // Deactivation is scoped to this organization's membership; the user row is not disabled.
          await tx.execute(sql`
            UPDATE taali.organization_memberships
            SET status = ${patch.isActive ? 'active' : 'suspended'}
            WHERE organization_id = ${orgId}::uuid AND user_id = ${userId}::uuid
          `);
        }
        if (patch.roleCode !== undefined) {
          await tx.execute(sql`
            DELETE FROM taali.membership_roles
            WHERE organization_id = ${orgId}::uuid AND user_id = ${userId}::uuid
          `);
          await tx.execute(sql`
            INSERT INTO taali.membership_roles (membership_id, organization_id, user_id, role_id, granted_by)
            SELECT m.id, m.organization_id, m.user_id, r.id, ${actorUserId}::uuid
            FROM taali.organization_memberships m, taali.roles r
            WHERE m.organization_id = ${orgId}::uuid AND m.user_id = ${userId}::uuid AND r.code = ${patch.roleCode}
          `);
        }
        if (emailChanged || patch.isActive === false || patch.roleCode !== undefined) {
          await tx.execute(sql`
            UPDATE taali.auth_sessions SET revoked_at = COALESCE(revoked_at, now())
            WHERE user_id = ${userId}::uuid AND revoked_at IS NULL
          `);
        }
        if (emailChanged) {
          await tx.execute(sql`DELETE FROM taali.user_auth_credentials WHERE user_id = ${userId}::uuid`);
          await tx.execute(sql`
            UPDATE taali.password_reset_tokens SET consumed_at = now()
            WHERE user_id = ${userId}::uuid AND consumed_at IS NULL
          `);
        }
        await tx.execute(sql`
          INSERT INTO taali.audit_events (organization_id, event_type, entity_type, entity_id, actor_user_id, metadata)
          VALUES (${orgId}::uuid, 'org.user.updated', 'user', ${userId}::uuid, ${actorUserId}::uuid,
                  ${JSON.stringify({ fields: Object.keys(patch), emailChanged })}::jsonb)
        `);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('این ایمیل قبلاً در سامانه ثبت شده است.');
      throw error;
    }
    return this.get(orgId, userId);
  }
}
