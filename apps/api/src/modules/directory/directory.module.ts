import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../identity/permissions.guard';
import { DirectoryController } from './directory.controller';
import { DirectoryService } from './directory.service';

@Module({
  controllers: [DirectoryController],
  providers: [DirectoryService, PermissionsGuard],
})
export class DirectoryModule {}
