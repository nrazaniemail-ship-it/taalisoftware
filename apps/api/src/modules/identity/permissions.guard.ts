import {
  CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import {
  membershipRoles, rolePermissions, permissions, platformRoleAssignments,
} from '@taali/database';
import { TenantRequest } from '../organizations/tenant.guard';
import { REQUIRED_PERMISSIONS } from './permissions.decorator';

export function missingPermissions(required: string[], granted: Iterable<string>): string[] {
  const grantedSet = new Set(granted);
  return required.filter((permission) => !grantedSet.has(permission));
}

export function mergePermissionGrants(...grantSets: string[][]): string[] {
  return [...new Set(grantSets.flat())];
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(DATABASE) private readonly db: NodePgDatabase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_PERMISSIONS, [context.getHandler(), context.getClass()],
    ) ?? [];
    if (!required.length) return true;
    const request = context.switchToHttp().getRequest<TenantRequest>();
    const userId = request.principal?.userId;
    if (!userId) throw new UnauthorizedException('Authenticated user is required');

    const grantSets: string[][] = [];
    if (request.tenant) {
      const membershipGrants = await this.db.select({ code: permissions.code })
        .from(membershipRoles)
        .innerJoin(rolePermissions, eq(rolePermissions.roleId, membershipRoles.roleId))
        .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
        .where(and(
          eq(membershipRoles.membershipId, request.tenant.membershipId),
          eq(membershipRoles.organizationId, request.tenant.organizationId),
          inArray(permissions.code, required),
        ));
      grantSets.push(membershipGrants.map((grant) => grant.code));
    }

    // Center-scoped platform roles (including the protected Primary Owner) are
    // independent of organization membership and are evaluated by the API.
    const platformGrants = await this.db.select({ code: permissions.code })
      .from(platformRoleAssignments)
      .innerJoin(rolePermissions, eq(rolePermissions.roleId, platformRoleAssignments.roleId))
      .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
      .where(and(
        eq(platformRoleAssignments.userId, userId),
        eq(platformRoleAssignments.scopeType, 'center'),
        isNull(platformRoleAssignments.scopeId),
        isNull(platformRoleAssignments.revokedAt),
        inArray(permissions.code, required),
      ));
    grantSets.push(platformGrants.map((grant) => grant.code));

    const missing = missingPermissions(required, mergePermissionGrants(...grantSets));
    if (missing.length) throw new ForbiddenException(`Missing permission: ${missing.join(', ')}`);
    return true;
  }
}
