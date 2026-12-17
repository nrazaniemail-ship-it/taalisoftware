import {
  CanActivate, ExecutionContext, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { OidcTokenService, AuthenticatedPrincipal } from './oidc-token.service';
import { IdentityAccountService } from './identity-account.service';

export type AuthenticatedRequest = FastifyRequest & { principal?: AuthenticatedPrincipal };

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly tokens: OidcTokenService,
    private readonly accounts: IdentityAccountService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    try {
      const verified = await this.tokens.verify(header.slice(7).trim());
      const account = await this.accounts.resolve(verified);
      request.principal = { ...verified, ...account };
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      // Do not expose identity, account-existence or token-validation details.
      throw new UnauthorizedException('Invalid token or unavailable account');
    }
  }
}
