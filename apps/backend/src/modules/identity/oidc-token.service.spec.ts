import { describe, expect, it } from 'vitest';
import { OidcTokenService } from './oidc-token.service';

describe('OidcTokenService', () => {
  it('rejects malformed token input', async () => {
    const service = new OidcTokenService({
      issuer: 'http://localhost:8080/realms/taali',
      audience: 'taali-api',
      jwksUri: 'http://localhost:8080/realms/taali/protocol/openid-connect/certs',
    });
    await expect(service.verify('not-a-jwt')).rejects.toBeTruthy();
  });
});
