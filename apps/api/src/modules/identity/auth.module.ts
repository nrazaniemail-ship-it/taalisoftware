import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OidcTokenService } from './oidc-token.service';
import { AccessTokenGuard } from './access-token.guard';

@Global()
@Module({
  providers: [
    {
      provide: OidcTokenService,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new OidcTokenService({
        issuer: config.getOrThrow<string>('OIDC_ISSUER'),
        audience: config.getOrThrow<string>('OIDC_AUDIENCE'),
        jwksUri: config.getOrThrow<string>('OIDC_JWKS_URI'),
      }),
    },
    AccessTokenGuard,
  ],
  exports: [AccessTokenGuard, OidcTokenService],
})
export class AuthModule {}
