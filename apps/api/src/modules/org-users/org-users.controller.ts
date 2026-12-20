import {
  BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, ParseUUIDPipe, Patch, Post,
  Req, UnauthorizedException, UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard } from '../identity/access-token.guard';
import { CredentialIssuerService } from '../identity/credential-issuer.service';
import { RequirePermissions } from '../identity/permissions.decorator';
import { PermissionsGuard } from '../identity/permissions.guard';
import { TenantGuard, TenantRequest } from '../organizations/tenant.guard';
import { parseCreateOrgUser, parseUpdateOrgUser } from './org-users-input';
import { OrgUsersService } from './org-users.service';

function tenant(request: TenantRequest) {
  if (!request.tenant) throw new UnauthorizedException('Organization context is required');
  return request.tenant;
}

/** Organization-portal user management: profile + "نام کاربری و رمز ورود" for this organization only. */
@Controller('org/users')
@UseGuards(AccessTokenGuard, TenantGuard, PermissionsGuard)
@RequirePermissions('organization.users.manage')
export class OrgUsersController {
  constructor(
    @Inject(OrgUsersService) private readonly users: OrgUsersService,
    @Inject(CredentialIssuerService) private readonly credentials: CredentialIssuerService,
  ) {}

  @Get()
  async list(@Req() request: TenantRequest) {
    return { data: await this.users.list(tenant(request).organizationId) };
  }

  @Post()
  async create(@Body() body: unknown, @Req() request: TenantRequest) {
    const t = tenant(request);
    return { data: await this.users.create(t.organizationId, parseCreateOrgUser(body), t.userId) };
  }

  @Patch(':userId')
  async update(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: unknown,
    @Req() request: TenantRequest,
  ) {
    const t = tenant(request);
    return { data: await this.users.update(t.organizationId, userId, parseUpdateOrgUser(body), t.userId) };
  }

  @Post(':userId/credentials/issue')
  @HttpCode(HttpStatus.OK)
  async issue(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() request: TenantRequest & { ip?: string },
  ) {
    const t = tenant(request);
    const row = await this.users.get(t.organizationId, userId);
    if (!row.isActive) throw new BadRequestException('حساب این کاربر غیرفعال است.');
    const result = await this.credentials.issue(userId, t.userId, request.ip);
    return { data: { emailStatus: result.emailStatus, sentTo: result.email, expiresAt: result.expiresAt } };
  }
}
