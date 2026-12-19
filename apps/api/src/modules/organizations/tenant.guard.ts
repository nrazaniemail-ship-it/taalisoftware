import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { eq, and, sql } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import { organizationMemberships } from '@taali/database';
import { AuthenticatedRequest } from '../identity/access-token.guard';
import { TenantContext } from './tenant-context';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const NO_MEMBERSHIP = '00000000-0000-0000-0000-000000000000';

export type TenantRequest = AuthenticatedRequest & { tenant?: TenantContext };

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(@Inject(DATABASE) private readonly db: NodePgDatabase) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TenantRequest>();
    const principal = request.principal;
    if (!principal?.userId) throw new UnauthorizedException();
    const organizationId = request.headers['x-organization-id'];
    if (typeof organizationId !== 'string' || !UUID_PATTERN.test(organizationId)) {
      throw new ForbiddenException('X-Organization-Id required');
    }

    const [membership] = await this.db.select({
      id: organizationMemberships.id,
      organizationId: organizationMemberships.organizationId,
      status: organizationMemberships.status,
    }).from(organizationMemberships).where(and(
      eq(organizationMemberships.userId, principal.userId),
      eq(organizationMemberships.organizationId, organizationId),
      eq(organizationMemberships.status, 'active'),
    )).limit(1);

    if (!membership) {
      // The registered Primary Owner supervises every organization without a membership;
      // permissions still come only from the owner's center role (no org-level write access).
      if (await this.isPrimaryOwner(principal.userId) && await this.activeOrganizationExists(organizationId)) {
        request.tenant = { organizationId, membershipId: NO_MEMBERSHIP, userId: principal.userId, subject: principal.subject };
        return true;
      }
      throw new ForbiddenException('No active membership in selected organization');
    }
    request.tenant = {
      organizationId: membership.organizationId,
      membershipId: membership.id,
      userId: principal.userId,
      subject: principal.subject,
    };
    return true;
  }

  private async isPrimaryOwner(userId: string): Promise<boolean> {
    const r = await this.db.execute(sql`
      SELECT 1 FROM taali.platform_owner WHERE singleton = 1 AND user_id = ${userId}::uuid
    `) as unknown as { rows: unknown[] };
    return r.rows.length > 0;
  }

  private async activeOrganizationExists(organizationId: string): Promise<boolean> {
    const r = await this.db.execute(sql`
      SELECT 1 FROM taali.organizations WHERE id = ${organizationId}::uuid AND status = 'active'
    `) as unknown as { rows: unknown[] };
    return r.rows.length > 0;
  }
}
