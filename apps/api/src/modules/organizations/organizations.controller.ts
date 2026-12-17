import {
  Controller, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Req,
  UnauthorizedException, UseGuards,
} from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, eq } from 'drizzle-orm';
import {
  organizations, organizationMemberships, users, membershipRoles,
  rolePermissions, permissions,
} from '@taali/database';
import { DATABASE } from '../../infrastructure/database/database.module';
import { AccessTokenGuard, AuthenticatedRequest } from '../identity/access-token.guard';

@Controller('organizations')
@UseGuards(AccessTokenGuard)
export class OrganizationsController {
  constructor(@Inject(DATABASE) private readonly db: NodePgDatabase) {}

  @Get()
  async list(@Req() request: AuthenticatedRequest) {
    const subject = request.principal?.subject;
    if (!subject) throw new UnauthorizedException();

    const data = await this.db.selectDistinct({
      id: organizations.id,
      code: organizations.code,
      legalName: organizations.legalName,
      displayName: organizations.displayName,
      status: organizations.status,
    })
      .from(organizations)
      .innerJoin(organizationMemberships, eq(organizationMemberships.organizationId, organizations.id))
      .innerJoin(users, eq(users.id, organizationMemberships.userId))
      .innerJoin(membershipRoles, and(
        eq(membershipRoles.membershipId, organizationMemberships.id),
        eq(membershipRoles.organizationId, organizationMemberships.organizationId),
        eq(membershipRoles.userId, organizationMemberships.userId),
      ))
      .innerJoin(rolePermissions, eq(rolePermissions.roleId, membershipRoles.roleId))
      .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
      .where(and(
        eq(users.externalSubject, subject),
        eq(users.status, 'active'),
        eq(organizationMemberships.status, 'active'),
        eq(permissions.code, 'organization.read'),
      ))
      .orderBy(organizations.displayName);

    return { data };
  }

  @Get(':id')
  async show(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    const subject = request.principal?.subject;
    if (!subject) throw new UnauthorizedException();

    const [organization] = await this.db.selectDistinct({
      id: organizations.id,
      code: organizations.code,
      legalName: organizations.legalName,
      displayName: organizations.displayName,
      status: organizations.status,
    })
      .from(organizations)
      .innerJoin(organizationMemberships, eq(organizationMemberships.organizationId, organizations.id))
      .innerJoin(users, eq(users.id, organizationMemberships.userId))
      .innerJoin(membershipRoles, and(
        eq(membershipRoles.membershipId, organizationMemberships.id),
        eq(membershipRoles.organizationId, organizationMemberships.organizationId),
        eq(membershipRoles.userId, organizationMemberships.userId),
      ))
      .innerJoin(rolePermissions, eq(rolePermissions.roleId, membershipRoles.roleId))
      .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
      .where(and(
        eq(organizations.id, id),
        eq(users.externalSubject, subject),
        eq(users.status, 'active'),
        eq(organizationMemberships.status, 'active'),
        eq(permissions.code, 'organization.read'),
      ))
      .limit(1);

    if (!organization) throw new NotFoundException('Organization not found');
    return { data: organization };
  }
}
