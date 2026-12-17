import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { AccessTokenGuard, AuthenticatedRequest } from './access-token.guard';

@Controller('me')
@UseGuards(AccessTokenGuard)
export class MeController {
  @Get()
  me(@Req() request: FastifyRequest & AuthenticatedRequest) {
    const principal = request.principal;
    return { data: { subject: principal?.subject, email: principal?.email, name: principal?.name } };
  }
}
