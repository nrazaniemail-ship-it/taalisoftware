import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../identity/permissions.guard';
import { TenantGuard } from '../organizations/tenant.guard';
import { OrgUsersController } from './org-users.controller';
import { OrgUsersService } from './org-users.service';

@Module({
  controllers: [OrgUsersController],
  providers: [OrgUsersService, PermissionsGuard, TenantGuard],
})
export class OrgUsersModule {}
