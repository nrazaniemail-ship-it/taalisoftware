import { Controller, Get, Inject, Req, UseGuards } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { FastifyRequest } from 'fastify';
import { DATABASE } from '../../infrastructure/database/database.module';
import { AccessTokenGuard, AuthenticatedRequest } from './access-token.guard';

@Controller('me')
@UseGuards(AccessTokenGuard)
export class MeController {
  constructor(@Inject(DATABASE) private readonly db: NodePgDatabase) {}

  @Get()
  me(@Req() request: FastifyRequest & AuthenticatedRequest) {
    const principal = request.principal;
    return {
      data: {
        id: principal?.userId,
        username: principal?.username,
        fullName: principal?.fullName,
        subject: principal?.subject,
        email: principal?.email,
        emailVerified: principal?.emailVerified,
      },
    };
  }

  /**
   * Which login portals this account may enter. Computed from PostgreSQL only:
   * center = an active center-scoped platform role with center.portal.access;
   * organization = an active membership role (or organization/project-scoped
   * platform role) with organization.portal.access.
   */
  @Get('portals')
  async portals(@Req() request: FastifyRequest & AuthenticatedRequest) {
    const userId = request.principal?.userId;
    if (!userId) return { data: { center: false, organization: false } };
    const result = await this.db.execute(sql`
      SELECT
        EXISTS (
          SELECT 1 FROM taali.platform_role_assignments a
          JOIN taali.role_permissions rp ON rp.role_id = a.role_id
          JOIN taali.permissions p ON p.id = rp.permission_id
          WHERE a.user_id = ${userId}::uuid AND a.scope_type = 'center'
            AND a.revoked_at IS NULL AND p.code = 'center.portal.access'
        ) AS center,
        (
          EXISTS (
            SELECT 1 FROM taali.organization_memberships m
            JOIN taali.membership_roles mr ON mr.membership_id = m.id
            JOIN taali.role_permissions rp ON rp.role_id = mr.role_id
            JOIN taali.permissions p ON p.id = rp.permission_id
            WHERE m.user_id = ${userId}::uuid AND m.status = 'active'
              AND p.code = 'organization.portal.access'
          ) OR EXISTS (
            SELECT 1 FROM taali.platform_role_assignments a
            JOIN taali.role_permissions rp ON rp.role_id = a.role_id
            JOIN taali.permissions p ON p.id = rp.permission_id
            WHERE a.user_id = ${userId}::uuid AND a.scope_type IN ('organization', 'project')
              AND a.revoked_at IS NULL AND p.code = 'organization.portal.access'
          )
          OR EXISTS (
            SELECT 1 FROM taali.platform_owner po WHERE po.singleton = 1 AND po.user_id = ${userId}::uuid
          )
        ) AS organization
    `) as unknown as { rows: Array<{ center: boolean; organization: boolean }> };
    const row = result.rows[0];
    return { data: { center: row?.center === true, organization: row?.organization === true } };
  }
}
