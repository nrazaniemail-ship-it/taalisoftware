import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import { CreateSubmissionInput } from './submission-input';

interface QueryRows<T> { rows: T[] }

const COLS = sql`
  s.id, s.organization_id AS "organizationId", o.display_name AS "organizationName",
  s.project_id AS "projectId", pr.title AS "projectTitle", pr.code AS "projectCode",
  s.kind, s.title, s.status, s.review_note AS "reviewNote", s.payload_bytes AS "payloadBytes",
  s.payload_sha256 AS "payloadSha256", s.submitted_at AS "submittedAt", s.reviewed_at AS "reviewedAt",
  su.full_name AS "submittedByName"
`;
const FROM = sql`
  FROM taali.project_submissions s
  INNER JOIN taali.organizations o ON o.id = s.organization_id
  INNER JOIN taali.projects pr ON pr.id = s.project_id AND pr.organization_id = s.organization_id
  INNER JOIN taali.users su ON su.id = s.submitted_by
`;

@Injectable()
export class SubmissionsService {
  constructor(@Inject(DATABASE) private readonly db: NodePgDatabase) {}

  async projects(orgId: string) {
    const r = await this.db.execute(sql`
      SELECT id, code, title, status FROM taali.projects
      WHERE organization_id = ${orgId}::uuid AND status <> 'cancelled'
      ORDER BY created_at DESC LIMIT 200
    `) as unknown as QueryRows<Record<string, unknown>>;
    return r.rows;
  }

  async create(orgId: string, input: CreateSubmissionInput, actorUserId: string) {
    // The project must already be defined by the Center for THIS organization.
    const project = await this.db.execute(sql`
      SELECT id FROM taali.projects
      WHERE id = ${input.projectId}::uuid AND organization_id = ${orgId}::uuid AND status <> 'cancelled'
    `) as unknown as QueryRows<{ id: string }>;
    if (!project.rows[0]) throw new BadRequestException('این پروژه برای سازمان شما در مرکز تعریف نشده است.');
    const pending = await this.db.execute(sql`
      SELECT 1 FROM taali.project_submissions
      WHERE project_id = ${input.projectId}::uuid AND kind = ${input.kind} AND status = 'pending'
    `) as unknown as QueryRows<unknown>;
    if (pending.rows[0]) throw new BadRequestException('یک سند در انتظار بررسی برای این پروژه وجود دارد.');
    return this.db.transaction(async (tx) => {
      const ins = await tx.execute(sql`
        INSERT INTO taali.project_submissions
          (organization_id, project_id, kind, title, payload, payload_sha256, payload_bytes, submitted_by)
        VALUES (${orgId}::uuid, ${input.projectId}::uuid, ${input.kind}, ${input.title},
                ${input.payloadJson}::jsonb, ${input.sha256}, ${input.bytes}, ${actorUserId}::uuid)
        RETURNING id, status, submitted_at AS "submittedAt"
      `) as unknown as QueryRows<{ id: string; status: string; submittedAt: string }>;
      const row = ins.rows[0];
      await tx.execute(sql`
        INSERT INTO taali.audit_events (organization_id, event_type, entity_type, entity_id, actor_user_id, metadata)
        VALUES (${orgId}::uuid, 'submission.created', 'project_submission', ${row?.id}::uuid, ${actorUserId}::uuid,
                ${JSON.stringify({ projectId: input.projectId, kind: input.kind, sha256: input.sha256 })}::jsonb)
      `);
      return row;
    });
  }

  async listForOrg(orgId: string) {
    const r = await this.db.execute(sql`
      SELECT ${COLS} ${FROM} WHERE s.organization_id = ${orgId}::uuid ORDER BY s.submitted_at DESC LIMIT 200
    `) as unknown as QueryRows<Record<string, unknown>>;
    return r.rows;
  }

  async listForCenter(status?: string, projectId?: string) {
    const pid = projectId && /^[0-9a-f-]{36}$/i.test(projectId) ? projectId : null;
    const st = status && ['pending', 'accepted', 'returned'].includes(status) ? status : null;
    const r = await this.db.execute(sql`
      SELECT ${COLS} ${FROM} WHERE (${st}::text IS NULL OR s.status = ${st})
        AND (${pid}::uuid IS NULL OR s.project_id = ${pid}::uuid)
      ORDER BY s.submitted_at DESC LIMIT 200
    `) as unknown as QueryRows<Record<string, unknown>>;
    return r.rows;
  }

  async getForCenter(id: string) {
    const r = await this.db.execute(sql`
      SELECT ${COLS}, s.payload ${FROM} WHERE s.id = ${id}::uuid
    `) as unknown as QueryRows<Record<string, unknown>>;
    if (!r.rows[0]) throw new NotFoundException('سند یافت نشد.');
    return r.rows[0];
  }

  async review(id: string, decision: 'accept' | 'return', note: string | null, actorUserId: string) {
    const status = decision === 'accept' ? 'accepted' : 'returned';
    return this.db.transaction(async (tx) => {
      const upd = await tx.execute(sql`
        UPDATE taali.project_submissions
        SET status = ${status}, review_note = ${note}, reviewed_by = ${actorUserId}::uuid, reviewed_at = now()
        WHERE id = ${id}::uuid AND status = 'pending'
        RETURNING id, organization_id AS "organizationId", status
      `) as unknown as QueryRows<{ id: string; organizationId: string; status: string }>;
      const row = upd.rows[0];
      if (!row) throw new BadRequestException('سند یافت نشد یا قبلاً بررسی شده است.');
      await tx.execute(sql`
        INSERT INTO taali.audit_events (organization_id, event_type, entity_type, entity_id, actor_user_id, metadata)
        VALUES (${row.organizationId}::uuid, ${`submission.${status}`}, 'project_submission', ${id}::uuid,
                ${actorUserId}::uuid, '{}'::jsonb)
      `);
      return row;
    });
  }
}
