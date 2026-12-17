import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { AccessTokenGuard, AuthenticatedRequest } from './access-token.guard';

@Controller('me')
@UseGuards(AccessTokenGuard)
export class MeController {
  @Get()
  me(@Req() request: FastifyRequest & AuthenticatedRequest) {
    const principal = request.principal;
    return {
      data: {
        id: principal?.userId,
        username: principal?.username,
        fullName: principal?.fullName,
        subject: principal?.subject,
        email: principal?.email,
        emailVerified: principal?.emailVerified,
      },
    };
  }
}
