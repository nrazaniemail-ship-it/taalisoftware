import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { eq, and } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import { organizationMemberships } from '@taali/database';
import { AuthenticatedRequest } from '../identity/access-token.guard';
import { TenantContext } from './tenant-context';

export type TenantRequest = AuthenticatedRequest & { tenant?: TenantContext };

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(@Inject(DATABASE) private readonly db: NodePgDatabase) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TenantRequest>();
    const principal = request.principal;
    if (!principal?.userId) throw new UnauthorizedException();
    const organizationId = request.headers['x-organization-id'];
    if (typeof organizationId !== 'string') throw new ForbiddenException('X-Organization-Id required');

    const [membership] = await this.db.select({
      id: organizationMemberships.id,
      organizationId: organizationMemberships.organizationId,
      status: organizationMemberships.status,
    }).from(organizationMemberships).where(and(
      eq(organizationMemberships.userId, principal.userId),
      eq(organizationMemberships.organizationId, organizationId),
      eq(organizationMemberships.status, 'active'),
    )).limit(1);

    if (!membership) throw new ForbiddenException('No active membership in selected organization');
    request.tenant = {
      organizationId: membership.organizationId,
      membershipId: membership.id,
      userId: principal.userId,
      subject: principal.subject,
    };
    return true;
  }
}
