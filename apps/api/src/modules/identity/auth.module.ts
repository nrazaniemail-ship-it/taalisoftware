import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OidcTokenService } from './oidc-token.service';
import { IdentityAccountService } from './identity-account.service';
import { PasswordHasherService } from './password-hasher.service';
import { NativeSessionService } from './native-session.service';
import { NativeAuthenticationService } from './native-authentication.service';
import { NativeLoginThrottleService } from './native-login-throttle.service';
import { FirebaseAuthenticationService } from './firebase-authentication.service';
import { AccessTokenGuard } from './access-token.guard';
import { AuthController } from './auth.controller';
import { OwnerBootstrapController } from './owner-bootstrap.controller';
import { OwnerBootstrapService } from './owner-bootstrap.service';
import { CredentialIssuerService } from './credential-issuer.service';
import { PasswordRecoveryService } from './password-recovery.service';
import { MfaService } from './mfa.service';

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
      NativeSessionService,
      NativeAuthenticationService,
      NativeLoginThrottleService,
      PasswordHasherService,
    CredentialIssuerService,
    PasswordRecoveryService,
    MfaService,
    FirebaseAuthenticationService,
    OwnerBootstrapService,
    AccessTokenGuard,
  ],
  exports: [
    AccessTokenGuard,
    OidcTokenService,
    IdentityAccountService,
    OwnerBootstrapService,
    NativeSessionService,
    PasswordHasherService,
    CredentialIssuerService,
    MfaService,
  ],
})
export class AuthModule {}
