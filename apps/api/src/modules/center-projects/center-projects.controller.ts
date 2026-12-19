import {
  Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, ParseUUIDPipe, Patch, Post, Req,
  UnauthorizedException, UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard, AuthenticatedRequest } from '../identity/access-token.guard';
import { RequirePermissions } from '../identity/permissions.decorator';
import { PermissionsGuard } from '../identity/permissions.guard';
import { parseCreateOrganization, parseCreateProject, parseUpdateProject } from './center-projects-input';
import { CenterProjectsService } from './center-projects.service';

function actor(request: AuthenticatedRequest): string {
  const id = request.principal?.userId;
  if (!id) throw new UnauthorizedException();
  return id;
}

/** Center = supervising body: it registers organizations and defines their projects. */
@Controller('center')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class CenterProjectsController {
  constructor(@Inject(CenterProjectsService) private readonly service: CenterProjectsService) {}

  @Get('organizations')
  @RequirePermissions('organization.read')
  async organizations() { return { data: await this.service.organizations() }; }

  @Post('organizations')
  @RequirePermissions('organization.manage')
  async createOrganization(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    return { data: await this.service.createOrganization(parseCreateOrganization(body), actor(request)) };
  }

  @Get('model-versions')
  @RequirePermissions('project.read')
  async modelVersions() { return { data: await this.service.modelVersions() }; }

  @Get('projects')
  @RequirePermissions('project.read')
  async list() { return { data: await this.service.list() }; }

  @Get('projects/:id')
  @RequirePermissions('project.read')
  async show(@Param('id', ParseUUIDPipe) id: string) { return { data: await this.service.get(id) }; }

  @Post('projects')
  @RequirePermissions('project.manage')
  async create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    return { data: await this.service.create(parseCreateProject(body), actor(request)) };
  }

  @Patch('projects/:id')
  @RequirePermissions('project.manage')
  async rename(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    return { data: await this.service.rename(id, parseUpdateProject(body).title, actor(request)) };
  }

  @Post('projects/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('project.manage')
  async cancel(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return { data: await this.service.cancel(id, actor(request)) };
  }
}
