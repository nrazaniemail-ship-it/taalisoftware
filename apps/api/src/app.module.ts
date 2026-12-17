import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './infrastructure/database/database.module';
import { AuthModule } from './modules/identity/auth.module';
import { HealthController } from './modules/health/health.controller';
import { MeController } from './modules/identity/me.controller';
import { TenantController } from './modules/organizations/tenant.controller';
import { OrganizationsController } from './modules/organizations/organizations.controller';
import { TenantModule } from './modules/organizations/tenant.module';
import { parseEnvironment } from '@taali/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/api/.env', '.env'],
      validate: (config) => ({ ...config, ...parseEnvironment(config) }),
    }),
    DatabaseModule,
    AuthModule,
    TenantModule,
  ],
  controllers: [HealthController, MeController, TenantController, OrganizationsController],
})
export class AppModule {}
