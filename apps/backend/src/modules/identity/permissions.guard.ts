import {
  CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, eq, inArray } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import { membershipRoles, rolePermissions, permissions } from '@taali/database';
import { TenantRequest } from '../organizations/tenant.guard';
import { REQUIRED_PERMISSIONS } from './permissions.decorator';

export function missingPermissions(required: string[], granted: Iterable<string>): string[] {
  const grantedSet = new Set(granted);
  return required.filter((permission) => !grantedSet.has(permission));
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
    if (!request.tenant) throw new ForbiddenException('Tenant context missing');

    const grants = await this.db.select({ code: permissions.code })
      .from(membershipRoles)
      .innerJoin(rolePermissions, eq(rolePermissions.roleId, membershipRoles.roleId))
      .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
      .where(and(
        eq(membershipRoles.membershipId, request.tenant.membershipId),
        eq(membershipRoles.organizationId, request.tenant.organizationId),
        inArray(permissions.code, required),
      ));
    const missing = missingPermissions(required, grants.map((grant) => grant.code));
    if (missing.length) throw new ForbiddenException(`Missing permission: ${missing.join(', ')}`);
    return true;
  }
}
