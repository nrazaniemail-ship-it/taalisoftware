import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../identity/permissions.guard';
import { TenantGuard } from '../organizations/tenant.guard';
import { CenterSubmissionsController, OrgSubmissionsController } from './submissions.controller';
import { SubmissionsService } from './submissions.service';

@Module({
  controllers: [OrgSubmissionsController, CenterSubmissionsController],
  providers: [SubmissionsService, PermissionsGuard, TenantGuard],
})
export class SubmissionsModule {}
