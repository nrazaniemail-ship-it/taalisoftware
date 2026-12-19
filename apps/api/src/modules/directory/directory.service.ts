import { randomInt } from 'node:crypto';
import {
  BadRequestException, ConflictException, Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import {
  CreateDirectoryInput, UpdateDirectoryInput, DIRECTORY_TYPES, DirectoryType,
} from './directory-input';

interface QueryRows<T> { rows: T[] }

function textArray(items: string[]) {
  return items.length
    ? sql`ARRAY[${sql.join(items.map((item) => sql`${item}`), sql`, `)}]::text[]`
    : sql`ARRAY[]::text[]`;
}

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateDirectoryCode(): string {
  let suffix = '';
  for (let i = 0; i < 6; i += 1) suffix += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `DR-${suffix}`;
}

function isUniqueViolation(error: unknown, constraintHint?: string): boolean {
  const e = error as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
  const code = e?.code ?? e?.cause?.code;
  const constraint = e?.constraint ?? e?.cause?.constraint ?? '';
  return code === '23505' && (!constraintHint || constraint.includes(constraintHint));
}

function assertCenterType(type: string): void {
  if (type === 'organization_contact') {
    throw new BadRequestException('کاربران درگاه سازمان‌ها فقط در تنظیمات همان درگاه تعریف می‌شوند.');
  }
}

export interface DirectoryRow {
  id: string;
  userId: string;
  directoryCode: string;
  directoryType: DirectoryType;
  fullName: string;
  email: string | null;
  phone: string | null;
  specialties: string[];
  experienceYears: number | null;
  qualificationStatus: string;
  isActive: boolean;
  credentialStatus: 'none' | 'temporary' | 'expired' | 'active';
  lastCredentialEmail: 'sent' | 'failed' | 'pending' | null;
  roles: string[];
}

const SELECT_ROWS = sql`
  SELECT
    p.id, p.user_id AS "userId", p.directory_code AS "directoryCode",
    p.directory_type AS "directoryType", u.full_name AS "fullName", u.email,
    u.phone AS "phone", p.specialties, p.experience_years AS "experienceYears",
    p.qualification_status AS "qualificationStatus", p.is_active AS "isActive",
    CASE
      WHEN c.user_id IS NULL THEN 'none'
      WHEN c.must_change_password AND c.temporary_password_expires_at > now() THEN 'temporary'
      WHEN c.must_change_password THEN 'expired'
      ELSE 'active'
    END AS "credentialStatus",
    (SELECT o.status FROM taali.email_outbox o
       WHERE o.user_id = p.user_id AND o.kind = 'credentials'
       ORDER BY o.created_at DESC LIMIT 1) AS "lastCredentialEmail",
    COALESCE((SELECT array_agg(r.code ORDER BY r.code)
       FROM taali.platform_role_assignments a
       INNER JOIN taali.roles r ON r.id = a.role_id
       WHERE a.user_id = p.user_id AND a.scope_type = 'center' AND a.revoked_at IS NULL),
       ARRAY[]::varchar[]) AS roles
  FROM taali.directory_profiles p
  INNER JOIN taali.users u ON u.id = p.user_id
  LEFT JOIN taali.user_auth_credentials c ON c.user_id = p.user_id
`;

@Injectable()
export class DirectoryService {
  constructor(@Inject(DATABASE) private readonly db: NodePgDatabase) {}

  async list(query: { q?: string; type?: string; limit?: number; offset?: number }): Promise<DirectoryRow[]> {
    const limit = Math.min(Math.max(Number(query.limit) || 100, 1), 200);
    const offset = Math.max(Number(query.offset) || 0, 0);
    const type = query.type && (DIRECTORY_TYPES as readonly string[]).includes(query.type) ? query.type : null;
    const q = (query.q ?? '').trim().slice(0, 100).replace(/[%_\\]/g, (m) => `\\${m}`);
    const like = q ? `%${q}%` : null;
    const result = await this.db.execute(sql`
      ${SELECT_ROWS}
      WHERE p.directory_type <> 'organization_contact'
        AND (${type}::text IS NULL OR p.directory_type = ${type})
        AND (${like}::text IS NULL OR u.full_name ILIKE ${like}
             OR lower(u.email) LIKE lower(${like}) OR p.directory_code ILIKE ${like})
      ORDER BY u.full_name
      LIMIT ${limit} OFFSET ${offset}
    `) as unknown as QueryRows<DirectoryRow>;
    return result.rows;
  }

  async get(id: string): Promise<DirectoryRow> {
    const result = await this.db.execute(sql`${SELECT_ROWS} WHERE p.id = ${id}::uuid`) as unknown as QueryRows<DirectoryRow>;
    const row = result.rows[0];
    // Organization-portal users are managed by their own organization's portal manager.
    if (!row || row.directoryType === 'organization_contact') throw new NotFoundException('فرد یافت نشد.');
    return row;
  }

  async create(input: CreateDirectoryInput, actorUserId: string): Promise<DirectoryRow> {
    assertCenterType(input.directoryType);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = generateDirectoryCode();
      try {
        const profileId = await this.db.transaction(async (tx) => {
          const user = await tx.execute(sql`
            INSERT INTO taali.users (id, email, phone, full_name, status)
            VALUES (gen_random_uuid(), ${input.email}, ${input.phone}, ${input.fullName}, 'active')
            RETURNING id
          `) as unknown as QueryRows<{ id: string }>;
          const userId = user.rows[0]?.id;
          if (!userId) throw new BadRequestException('ایجاد فرد انجام نشد.');
          const profile = await tx.execute(sql`
            INSERT INTO taali.directory_profiles (
              id, user_id, directory_code, directory_type, phone, specialties,
              qualification_status, is_active, experience_years, created_by
            )
            VALUES (gen_random_uuid(), ${userId}::uuid, ${code}, ${input.directoryType}, ${input.phone},
                    ${textArray(input.specialties)},
                    'pending', true, ${input.experienceYears}, ${actorUserId}::uuid)
            RETURNING id
          `) as unknown as QueryRows<{ id: string }>;
          await tx.execute(sql`
            INSERT INTO taali.audit_events (event_type, entity_type, entity_id, actor_user_id, metadata)
            VALUES ('directory.profile.created', 'user', ${userId}::uuid, ${actorUserId}::uuid,
                    ${JSON.stringify({ directoryCode: code, directoryType: input.directoryType })}::jsonb)
          `);
          return profile.rows[0]?.id as string;
        });
        return await this.get(profileId);
      } catch (error) {
        if (isUniqueViolation(error, 'directory_code')) continue;
        if (isUniqueViolation(error)) {
          throw new ConflictException('این ایمیل قبلاً در سامانه ثبت شده است.');
        }
        throw error;
      }
    }
    throw new ConflictException('تولید شناسه دایرکتوری انجام نشد؛ دوباره تلاش کنید.');
  }

  async update(id: string, patch: UpdateDirectoryInput, actorUserId: string): Promise<DirectoryRow> {
    if (patch.directoryType !== undefined) assertCenterType(patch.directoryType);
    const current = await this.get(id);
    if (patch.isActive === false && current.userId === actorUserId) {
      throw new BadRequestException('امکان غیرفعال کردن حساب خودتان وجود ندارد.');
    }
    try {
      await this.db.transaction(async (tx) => {
        const emailChanged = patch.email !== undefined && patch.email !== (current.email ?? '').toLowerCase();
        const userSets = [
          patch.fullName !== undefined ? sql`full_name = ${patch.fullName}` : null,
          patch.phone !== undefined ? sql`phone = ${patch.phone}` : null,
          emailChanged ? sql`email = ${patch.email}` : null,
          patch.isActive !== undefined ? sql`status = ${patch.isActive ? 'active' : 'disabled'}` : null,
        ].filter((part): part is ReturnType<typeof sql> => part !== null);
        if (userSets.length) {
          await tx.execute(sql`
            UPDATE taali.users SET ${sql.join(userSets, sql`, `)}, updated_at = now()
            WHERE id = ${current.userId}::uuid
          `);
        }
        const profileSets = [
          patch.directoryType !== undefined ? sql`directory_type = ${patch.directoryType}` : null,
          patch.phone !== undefined ? sql`phone = ${patch.phone}` : null,
          patch.specialties !== undefined
            ? sql`specialties = ${textArray(patch.specialties)}`
            : null,
          patch.experienceYears !== undefined ? sql`experience_years = ${patch.experienceYears}` : null,
          patch.qualificationStatus !== undefined ? sql`qualification_status = ${patch.qualificationStatus}` : null,
          patch.isActive !== undefined ? sql`is_active = ${patch.isActive}` : null,
        ].filter((part): part is ReturnType<typeof sql> => part !== null);
        if (profileSets.length) {
          await tx.execute(sql`
            UPDATE taali.directory_profiles SET ${sql.join(profileSets, sql`, `)}, updated_at = now()
            WHERE id = ${id}::uuid
          `);
        }
        if (emailChanged || patch.isActive === false) {
          // A changed login identifier or a disabled account must not keep working sessions.
          await tx.execute(sql`
            UPDATE taali.auth_sessions SET revoked_at = COALESCE(revoked_at, now())
            WHERE user_id = ${current.userId}::uuid AND revoked_at IS NULL
          `);
        }
        if (emailChanged) {
          // The old password was issued to the old address: remove it so the new
          // address must receive a freshly issued credential.
          await tx.execute(sql`DELETE FROM taali.user_auth_credentials WHERE user_id = ${current.userId}::uuid`);
          await tx.execute(sql`
            UPDATE taali.password_reset_tokens SET consumed_at = now()
            WHERE user_id = ${current.userId}::uuid AND consumed_at IS NULL
          `);
        }
        await tx.execute(sql`
          INSERT INTO taali.audit_events (event_type, entity_type, entity_id, actor_user_id, metadata)
          VALUES ('directory.profile.updated', 'user', ${current.userId}::uuid, ${actorUserId}::uuid,
                  ${JSON.stringify({ fields: Object.keys(patch), emailChanged })}::jsonb)
        `);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('این ایمیل قبلاً در سامانه ثبت شده است.');
      if (error instanceof Error && /Primary owner/.test(error.message)) {
        throw new BadRequestException('هویت و وضعیت مالک اصلی قابل تغییر نیست.');
      }
      throw error;
    }
    return this.get(id);
  }

  async changeRole(
    id: string,
    roleCode: string,
    action: 'grant' | 'revoke',
    actorUserId: string,
  ): Promise<DirectoryRow> {
    const current = await this.get(id);
    if (action === 'grant') {
      const inserted = await this.db.execute(sql`
        INSERT INTO taali.platform_role_assignments (id, user_id, role_id, scope_type, scope_id, granted_by)
        SELECT gen_random_uuid(), ${current.userId}::uuid, r.id, 'center', NULL, ${actorUserId}::uuid
        FROM taali.roles r
        WHERE r.code = ${roleCode}
          AND NOT EXISTS (
            SELECT 1 FROM taali.platform_role_assignments a
            WHERE a.user_id = ${current.userId}::uuid AND a.role_id = r.id
              AND a.scope_type = 'center' AND a.revoked_at IS NULL)
        RETURNING id
      `) as unknown as QueryRows<{ id: string }>;
      if (!inserted.rows[0] && !current.roles.includes(roleCode)) {
        throw new BadRequestException('نقش در سامانه تعریف نشده است.');
      }
    } else {
      await this.db.execute(sql`
        UPDATE taali.platform_role_assignments a SET revoked_at = now()
        FROM taali.roles r
        WHERE r.id = a.role_id AND r.code = ${roleCode}
          AND a.user_id = ${current.userId}::uuid AND a.scope_type = 'center' AND a.revoked_at IS NULL
      `);
    }
    await this.db.execute(sql`
      INSERT INTO taali.audit_events (event_type, entity_type, entity_id, actor_user_id, metadata)
      VALUES (${`directory.role.${action}`}, 'user', ${current.userId}::uuid, ${actorUserId}::uuid,
              ${JSON.stringify({ roleCode })}::jsonb)
    `);
    return this.get(id);
  }
}
