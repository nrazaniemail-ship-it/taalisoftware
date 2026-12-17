import { Module } from '@nestjs/common';
import { TenantGuard } from './tenant.guard';
import { PermissionsGuard } from '../identity/permissions.guard';
@Module({ providers: [TenantGuard, PermissionsGuard], exports: [TenantGuard, PermissionsGuard] })
export class TenantModule {}
