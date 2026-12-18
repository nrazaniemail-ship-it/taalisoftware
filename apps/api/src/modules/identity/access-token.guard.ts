import {
  CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FastifyRequest } from 'fastify';
import { OidcTokenService, AuthenticatedPrincipal } from './oidc-token.service';
import { IdentityAccountService } from './identity-account.service';
import { NativeSessionService } from './native-session.service';

export const ALLOW_PASSWORD_CHANGE_SESSION = 'allowPasswordChangeSession';

export type AuthenticatedRequest = FastifyRequest & { principal?: AuthenticatedPrincipal };

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    @Inject(OidcTokenService) private readonly tokens: OidcTokenService,
    @Inject(IdentityAccountService) private readonly accounts: IdentityAccountService,
    @Inject(NativeSessionService) private readonly nativeSessions: NativeSessionService,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    const token = header.slice(7).trim();

    try {
      // Native opaque tokens are exactly 32 random bytes encoded as base64url.
      // JWTs continue through the existing OIDC/Firebase verifier unchanged.
      if (/^[A-Za-z0-9_-]{43}$/.test(token)) {
        const session = await this.nativeSessions.validateSession(token);
        if (
          session.sessionType === 'password_change' &&
          !this.reflector.getAllAndOverride<boolean>(
            ALLOW_PASSWORD_CHANGE_SESSION,
            [context.getHandler(), context.getClass()],
          )
        ) {
          throw new UnauthorizedException('Password change is required');
        }

        const account = await this.accounts.resolveByUserId(session.userId);
        request.principal = {
          subject: `native:${session.userId}`,
          emailVerified: false,
          claims: {},
          ...account,
        };
        return true;
      }

      const verified = await this.tokens.verify(token);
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
