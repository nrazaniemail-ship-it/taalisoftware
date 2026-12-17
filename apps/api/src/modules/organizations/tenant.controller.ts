import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../identity/access-token.guard';
import { RequirePermissions } from '../identity/permissions.decorator';
import { PermissionsGuard } from '../identity/permissions.guard';
import { TenantGuard, TenantRequest } from './tenant.guard';

@Controller('tenant')
@UseGuards(AccessTokenGuard, TenantGuard, PermissionsGuard)
export class TenantController {
  @Get('context')
  @RequirePermissions('organization.read')
  context(@Req() request: TenantRequest) {
    return { data: request.tenant };
  }
}
