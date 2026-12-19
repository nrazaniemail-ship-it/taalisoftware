import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../identity/permissions.guard';
import { CenterProjectsController } from './center-projects.controller';
import { CenterProjectsService } from './center-projects.service';

@Module({
  controllers: [CenterProjectsController],
  providers: [CenterProjectsService, PermissionsGuard],
})
export class CenterProjectsModule {}
