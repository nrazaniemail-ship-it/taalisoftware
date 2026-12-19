import {
  BadRequestException, ConflictException, Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { randomInt } from 'node:crypto';
import { DATABASE } from '../../infrastructure/database/database.module';
import { CreateOrganizationInput, CreateProjectInput } from './center-projects-input';

interface QueryRows<T> { rows: T[] }

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
function randomCode(prefix: string): string {
  let s = '';
  for (let i = 0; i < 5; i += 1) s += ALPHABET[randomInt(ALPHABET.length)];
  return `${prefix}-${s}`;
}

function isUnique(error: unknown, hint?: string): boolean {
  const e = error as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
  const code = e?.code ?? e?.cause?.code;
  const constraint = e?.constraint ?? e?.cause?.constraint ?? '';
  return code === '23505' && (!hint || constraint.includes(hint));
}

const PROJECT_SELECT = sql`
  SELECT p.id, p.code, p.title, p.status, p.created_at AS "createdAt", p.updated_at AS "updatedAt",
    p.organization_id AS "organizationId", o.display_name AS "organizationName", o.code AS "organizationCode",
    mv.title AS "modelTitle", mv.version_no AS "modelVersion",
    COALESCE((SELECT json_agg(json_build_object('userId', t.user_id, 'fullName', u.full_name, 'role', t.team_role)
        ORDER BY t.team_role, u.full_name)
      FROM taali.project_assessor_team t JOIN taali.users u ON u.id = t.user_id
      WHERE t.project_id = p.id), '[]'::json) AS team
  FROM taali.projects p
  JOIN taali.organizations o ON o.id = p.organization_id
  JOIN taali.model_versions mv ON mv.id = p.model_version_id
`;

@Injectable()
export class CenterProjectsService {
  constructor(@Inject(DATABASE) private readonly db: NodePgDatabase) {}

  async organizations() {
    const r = await this.db.execute(sql`
      SELECT o.id, o.code, o.legal_name AS "legalName", o.display_name AS "displayName", o.status,
        o.industry, o.size_category AS "sizeCategory",
        (SELECT count(*) FROM taali.projects p WHERE p.organization_id = o.id)::int AS "projectCount"
      FROM taali.organizations o ORDER BY o.display_name
    `) as unknown as QueryRows<Record<string, unknown>>;
    return r.rows;
  }

  async createOrganization(input: CreateOrganizationInput, actorUserId: string) {
    try {
      const r = await this.db.execute(sql`
        INSERT INTO taali.organizations (code, legal_name, display_name, industry, size_category)
        VALUES (${input.code}, ${input.legalName}, ${input.displayName}, ${input.industry}, ${input.sizeCategory})
        RETURNING id, code, legal_name AS "legalName", display_name AS "displayName", status,
          industry, size_category AS "sizeCategory"
      `) as unknown as QueryRows<{ id: string }>;
      const row = r.rows[0];
      await this.db.execute(sql`
        INSERT INTO taali.audit_events (organization_id, event_type, entity_type, entity_id, actor_user_id)
        VALUES (${row?.id}::uuid, 'organization.created', 'organization', ${row?.id}::uuid, ${actorUserId}::uuid)
      `);
      return row;
    } catch (error) {
      if (isUnique(error)) throw new ConflictException('کد سازمان تکراری است.');
      throw error;
    }
  }

  async modelVersions() {
    const r = await this.db.execute(sql`
      SELECT mv.id, mv.title, mv.version_no AS "versionNo", m.title AS "modelTitle"
      FROM taali.model_versions mv JOIN taali.excellence_models m ON m.id = mv.model_id
      WHERE mv.status = 'published' ORDER BY mv.published_at DESC NULLS LAST
    `) as unknown as QueryRows<Record<string, unknown>>;
    return r.rows;
  }

  async list() {
    const r = await this.db.execute(sql`${PROJECT_SELECT} ORDER BY p.created_at DESC LIMIT 500`) as unknown as QueryRows<Record<string, unknown>>;
    return r.rows;
  }

  async get(id: string) {
    const r = await this.db.execute(sql`${PROJECT_SELECT} WHERE p.id = ${id}::uuid`) as unknown as QueryRows<Record<string, unknown>>;
    if (!r.rows[0]) throw new NotFoundException('پروژه یافت نشد.');
    return r.rows[0];
  }

  /** Lead must hold the lead_assessor center role, assessors the assessor role; all active directory users. */
  private async assertTeam(lead: string, assessors: string[]): Promise<void> {
    const r = await this.db.execute(sql`
      SELECT u.id,
        bool_or(r.code = 'lead_assessor') AS "isLead", bool_or(r.code = 'assessor') AS "isAssessor"
      FROM taali.users u
      JOIN taali.directory_profiles dp ON dp.user_id = u.id AND dp.is_active
        AND dp.directory_type <> 'organization_contact'
      JOIN taali.platform_role_assignments a ON a.user_id = u.id AND a.scope_type = 'center' AND a.revoked_at IS NULL
      JOIN taali.roles r ON r.id = a.role_id
      WHERE u.status = 'active' AND u.id = ANY(ARRAY[${sql.join([lead, ...assessors].map((id) => sql`${id}::uuid`), sql`, `)}])
      GROUP BY u.id
    `) as unknown as QueryRows<{ id: string; isLead: boolean; isAssessor: boolean }>;
    const byId = new Map(r.rows.map((row) => [row.id, row]));
    if (!byId.get(lead)?.isLead) throw new BadRequestException('سرارزیاب باید فردی فعال با نقش «سرارزیاب» در دایرکتوری مرکز باشد.');
    for (const id of assessors) {
      if (!byId.get(id)?.isAssessor) throw new BadRequestException('هر سه ارزیاب باید افرادی فعال با نقش «ارزیاب» در دایرکتوری مرکز باشند.');
    }
  }

  async create(input: CreateProjectInput, actorUserId: string) {
    await this.assertTeam(input.leadAssessorId, input.assessorIds);
    const org = await this.db.execute(sql`
      SELECT id FROM taali.organizations WHERE id = ${input.organizationId}::uuid AND status = 'active'
    `) as unknown as QueryRows<{ id: string }>;
    if (!org.rows[0]) throw new BadRequestException('سازمان فعال یافت نشد.');
    const mv = await this.db.execute(sql`
      SELECT id FROM taali.model_versions
      WHERE status = 'published' AND (${input.modelVersionId}::uuid IS NULL OR id = ${input.modelVersionId}::uuid)
      ORDER BY published_at DESC NULLS LAST LIMIT 1
    `) as unknown as QueryRows<{ id: string }>;
    const modelVersionId = mv.rows[0]?.id;
    if (!modelVersionId) throw new BadRequestException('هیچ نسخه منتشرشده‌ای از مدل تعالی در سامانه وجود ندارد.');

    const year = new Date().getUTCFullYear();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = randomCode('PRJ');
      try {
        const id = await this.db.transaction(async (tx) => {
          // One open award cycle per organization and year is created on first use.
          const cycle = await tx.execute(sql`
            INSERT INTO taali.award_cycles (organization_id, code, title, status)
            VALUES (${input.organizationId}::uuid, ${`C-${year}`}, ${`دوره ارزیابی ${year}`}, 'open')
            ON CONFLICT (organization_id, code) DO UPDATE SET code = EXCLUDED.code
            RETURNING id
          `) as unknown as QueryRows<{ id: string }>;
          const project = await tx.execute(sql`
            INSERT INTO taali.projects (organization_id, award_cycle_id, model_version_id, code, title, created_by)
            VALUES (${input.organizationId}::uuid, ${cycle.rows[0]?.id}::uuid, ${modelVersionId}::uuid,
                    ${code}, ${input.title}, ${actorUserId}::uuid)
            RETURNING id
          `) as unknown as QueryRows<{ id: string }>;
          const projectId = project.rows[0]?.id as string;
          await tx.execute(sql`
            INSERT INTO taali.project_assessor_team (project_id, organization_id, user_id, team_role, assigned_by)
            VALUES (${projectId}::uuid, ${input.organizationId}::uuid, ${input.leadAssessorId}::uuid, 'lead_assessor', ${actorUserId}::uuid)
          `);
          for (const userId of input.assessorIds) {
            await tx.execute(sql`
              INSERT INTO taali.project_assessor_team (project_id, organization_id, user_id, team_role, assigned_by)
              VALUES (${projectId}::uuid, ${input.organizationId}::uuid, ${userId}::uuid, 'assessor', ${actorUserId}::uuid)
            `);
          }
          await tx.execute(sql`
            INSERT INTO taali.audit_events (organization_id, event_type, entity_type, entity_id, actor_user_id, metadata)
            VALUES (${input.organizationId}::uuid, 'project.created', 'project', ${projectId}::uuid, ${actorUserId}::uuid,
                    ${JSON.stringify({ code })}::jsonb)
          `);
          return projectId;
        });
        return await this.get(id);
      } catch (error) {
        if (isUnique(error, 'code')) continue;
        throw error;
      }
    }
    throw new ConflictException('تولید کد پروژه انجام نشد؛ دوباره تلاش کنید.');
  }

  async rename(id: string, title: string, actorUserId: string) {
    const upd = await this.db.execute(sql`
      UPDATE taali.projects SET title = ${title}, updated_at = now()
      WHERE id = ${id}::uuid AND status <> 'cancelled' RETURNING organization_id AS "organizationId"
    `) as unknown as QueryRows<{ organizationId: string }>;
    if (!upd.rows[0]) throw new NotFoundException('پروژه یافت نشد یا لغو شده است.');
    await this.db.execute(sql`
      INSERT INTO taali.audit_events (organization_id, event_type, entity_type, entity_id, actor_user_id)
      VALUES (${upd.rows[0].organizationId}::uuid, 'project.renamed', 'project', ${id}::uuid, ${actorUserId}::uuid)
    `);
    return this.get(id);
  }

  /** "Delete" is a cancellation: only projects that have not started can be cancelled, and history is kept. */
  async cancel(id: string, actorUserId: string) {
    const upd = await this.db.execute(sql`
      UPDATE taali.projects SET status = 'cancelled', updated_at = now()
      WHERE id = ${id}::uuid AND status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM taali.project_submissions s WHERE s.project_id = projects.id)
      RETURNING organization_id AS "organizationId"
    `) as unknown as QueryRows<{ organizationId: string }>;
    if (!upd.rows[0]) throw new BadRequestException('فقط پروژه‌ای که هنوز آغاز نشده و سندی دریافت نکرده قابل لغو است.');
    await this.db.execute(sql`
      INSERT INTO taali.audit_events (organization_id, event_type, entity_type, entity_id, actor_user_id)
      VALUES (${upd.rows[0].organizationId}::uuid, 'project.cancelled', 'project', ${id}::uuid, ${actorUserId}::uuid)
    `);
    return this.get(id);
  }
}
