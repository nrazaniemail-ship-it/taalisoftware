import {
  Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, ParseUUIDPipe, Post, Query, Req,
  UnauthorizedException, UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard, AuthenticatedRequest } from '../identity/access-token.guard';
import { RequirePermissions } from '../identity/permissions.decorator';
import { PermissionsGuard } from '../identity/permissions.guard';
import { TenantGuard, TenantRequest } from '../organizations/tenant.guard';
import { parseCreateSubmission, parseReview } from './submission-input';
import { SubmissionsService } from './submissions.service';

function tenant(request: TenantRequest) {
  if (!request.tenant) throw new UnauthorizedException('Organization context is required');
  return request.tenant;
}

/** Organization portal side: send a completed statement/assessment to the Center. */
@Controller('org')
@UseGuards(AccessTokenGuard, TenantGuard, PermissionsGuard)
export class OrgSubmissionsController {
  constructor(@Inject(SubmissionsService) private readonly submissions: SubmissionsService) {}

  @Get('projects')
  @RequirePermissions('submission.read')
  async projects(@Req() request: TenantRequest) {
    return { data: await this.submissions.projects(tenant(request).organizationId) };
  }

  @Get('submissions')
  @RequirePermissions('submission.read')
  async list(@Req() request: TenantRequest) {
    return { data: await this.submissions.listForOrg(tenant(request).organizationId) };
  }

  @Post('submissions')
  @RequirePermissions('submission.create')
  async create(@Body() body: unknown, @Req() request: TenantRequest) {
    const t = tenant(request);
    return { data: await this.submissions.create(t.organizationId, parseCreateSubmission(body), t.userId) };
  }
}

/** Center side: the supervising body reviews documents received from organizations. */
@Controller('center/submissions')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class CenterSubmissionsController {
  constructor(@Inject(SubmissionsService) private readonly submissions: SubmissionsService) {}

  @Get()
  @RequirePermissions('submission.read')
  async list(@Query() query: { status?: string; projectId?: string }) {
    return { data: await this.submissions.listForCenter(query.status, query.projectId) };
  }

  @Get(':id')
  @RequirePermissions('submission.read')
  async show(@Param('id', ParseUUIDPipe) id: string) {
    return { data: await this.submissions.getForCenter(id) };
  }

  @Post(':id/review')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('submission.review')
  async review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = request.principal?.userId;
    if (!userId) throw new UnauthorizedException();
    const { decision, note } = parseReview(body);
    return { data: await this.submissions.review(id, decision, note, userId) };
  }
}
