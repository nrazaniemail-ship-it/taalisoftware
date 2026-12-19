import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './infrastructure/database/database.module';
import { AuthModule } from './modules/identity/auth.module';
import { HealthController } from './modules/health/health.controller';
import { MeController } from './modules/identity/me.controller';
import { TenantController } from './modules/organizations/tenant.controller';
import { OrganizationsController } from './modules/organizations/organizations.controller';
import { TenantModule } from './modules/organizations/tenant.module';
import { MailModule } from './modules/mail/mail.module';
import { DirectoryModule } from './modules/directory/directory.module';
import { OrgUsersModule } from './modules/org-users/org-users.module';
import { SubmissionsModule } from './modules/submissions/submissions.module';
import { CenterProjectsModule } from './modules/center-projects/center-projects.module';
import { parseEnvironment } from '@taali/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/api/.env', '.env'],
      validate: (config) => ({ ...config, ...parseEnvironment(config) }),
    }),
    DatabaseModule,
    MailModule,
    AuthModule,
    TenantModule,
    DirectoryModule,
    OrgUsersModule,
    SubmissionsModule,
    CenterProjectsModule,
  ],
  controllers: [HealthController, MeController, TenantController, OrganizationsController],
})
export class AppModule {}
