import {
  CanActivate, ExecutionContext, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { OidcTokenService, AuthenticatedPrincipal } from './oidc-token.service';

export type AuthenticatedRequest = FastifyRequest & { principal?: AuthenticatedPrincipal };

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(private readonly tokens: OidcTokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    try {
      request.principal = await this.tokens.verify(header.slice(7).trim());
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
