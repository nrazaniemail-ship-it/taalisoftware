import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OidcTokenService } from './oidc-token.service';
import { IdentityAccountService } from './identity-account.service';
import { FirebaseAuthenticationService } from './firebase-authentication.service';
import { AccessTokenGuard } from './access-token.guard';
import { AuthController } from './auth.controller';
import { OwnerBootstrapController } from './owner-bootstrap.controller';
import { OwnerBootstrapService } from './owner-bootstrap.service';

@Global()
@Module({
  controllers: [AuthController, OwnerBootstrapController],
  providers: [
    {
      provide: OidcTokenService,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new OidcTokenService({
        issuer: config.getOrThrow<string>('OIDC_ISSUER'),
        audience: config.getOrThrow<string>('OIDC_AUDIENCE'),
        jwksUri: config.getOrThrow<string>('OIDC_JWKS_URI'),
        requireVerifiedEmail: config.get<string>('OIDC_REQUIRE_VERIFIED_EMAIL') === 'true',
      }),
    },
    IdentityAccountService,
    FirebaseAuthenticationService,
    OwnerBootstrapService,
    AccessTokenGuard,
  ],
  exports: [AccessTokenGuard, OidcTokenService, IdentityAccountService, OwnerBootstrapService],
})
export class AuthModule {}
