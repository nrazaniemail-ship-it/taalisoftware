import { describe, expect, it } from 'vitest';
import { assertEmailVerification, OidcTokenService } from './oidc-token.service';

describe('OidcTokenService', () => {
  it('rejects malformed token input', async () => {
    const service = new OidcTokenService({
      issuer: 'http://localhost:8080/realms/taali',
      audience: 'taali-api',
      jwksUri: 'http://localhost:8080/realms/taali/protocol/openid-connect/certs',
    });
    await expect(service.verify('not-a-jwt')).rejects.toBeTruthy();
  });

  it('requires verified email when configured for Firebase', () => {
    expect(() => assertEmailVerification({ email_verified: false }, true))
      .toThrow('verified email');
    expect(() => assertEmailVerification({ email_verified: true }, true)).not.toThrow();
  });

  it('does not impose Firebase email verification on Keycloak CI tokens by default', () => {
    expect(() => assertEmailVerification({}, false)).not.toThrow();
  });
});
