import {
  Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, ParseUUIDPipe, Patch, Post,
  Query, Req, UnauthorizedException, UseGuards,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { AccessTokenGuard, AuthenticatedRequest } from '../identity/access-token.guard';
import { CredentialIssuerService } from '../identity/credential-issuer.service';
import { RequirePermissions } from '../identity/permissions.decorator';
import { PermissionsGuard } from '../identity/permissions.guard';
import {
  parseCreateDirectoryInput, parseRoleChange, parseUpdateDirectoryInput,
} from './directory-input';
import { DirectoryService } from './directory.service';

type Req_ = FastifyRequest & AuthenticatedRequest;

function actor(request: Req_): string {
  const id = request.principal?.userId;
  if (!id) throw new UnauthorizedException('Authenticated user is required');
  return id;
}

@Controller('center/directory')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class DirectoryController {
  constructor(
    @Inject(DirectoryService) private readonly directory: DirectoryService,
    @Inject(CredentialIssuerService) private readonly credentials: CredentialIssuerService,
  ) {}

  @Get()
  @RequirePermissions('directory.read')
  async list(@Query() query: { q?: string; type?: string; limit?: string; offset?: string }) {
    return {
      data: await this.directory.list({
        ...(query.q !== undefined ? { q: query.q } : {}),
        ...(query.type !== undefined ? { type: query.type } : {}),
        limit: Number(query.limit),
        offset: Number(query.offset),
      }),
    };
  }

  @Get(':id')
  @RequirePermissions('directory.read')
  async show(@Param('id', ParseUUIDPipe) id: string) {
    return { data: await this.directory.get(id) };
  }

  @Post()
  @RequirePermissions('directory.manage')
  async create(@Body() body: unknown, @Req() request: Req_) {
    return { data: await this.directory.create(parseCreateDirectoryInput(body), actor(request)) };
  }

  @Patch(':id')
  @RequirePermissions('directory.manage')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() request: Req_,
  ) {
    return { data: await this.directory.update(id, parseUpdateDirectoryInput(body), actor(request)) };
  }

  @Post(':id/roles')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('role.assign.center')
  async roles(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() request: Req_,
  ) {
    const change = parseRoleChange(body);
    return { data: await this.directory.changeRole(id, change.roleCode, change.action, actor(request)) };
  }

  /** "نام کاربری و رمز ورود": e-mails the login e-mail and a random temporary password. */
  @Post(':id/credentials/issue')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('account.invite')
  async issueCredentials(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Req_,
  ) {
    const profile = await this.directory.get(id);
    const result = await this.credentials.issue(profile.userId, actor(request), request.ip);
    // The response never contains the password.
    return {
      data: {
        emailStatus: result.emailStatus,
        sentTo: result.email,
        expiresAt: result.expiresAt,
      },
    };
  }
}
