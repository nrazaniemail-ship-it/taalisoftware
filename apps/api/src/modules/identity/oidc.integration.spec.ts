import { beforeAll, describe, expect, it } from 'vitest';
import { OidcTokenService } from './oidc-token.service';

const enabled = process.env.OIDC_INTEGRATION === '1';
const integration = describe.skipIf(!enabled);

integration('Keycloak OIDC integration', () => {
  let service: OidcTokenService;
  let token: string;

  beforeAll(async () => {
    const issuer = process.env.OIDC_ISSUER;
    const audience = process.env.OIDC_AUDIENCE;
    const jwksUri = process.env.OIDC_JWKS_URI;
    const tokenUrl = process.env.OIDC_TOKEN_URL;
    const clientId = process.env.OIDC_CLIENT_ID;
    const clientSecret = process.env.OIDC_CLIENT_SECRET;
    if (!issuer || !audience || !jwksUri || !tokenUrl || !clientId || !clientSecret) {
      throw new Error('OIDC integration environment is incomplete');
    }

    service = new OidcTokenService({ issuer, audience, jwksUri });
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    if (!response.ok) {
      throw new Error(`Keycloak token endpoint returned HTTP ${response.status}: ${await response.text()}`);
    }
    const payload = await response.json() as { access_token?: string };
    if (!payload.access_token) throw new Error('Keycloak response did not contain access_token');
    token = payload.access_token;
  }, 30_000);

  it('obtains a service token and validates signature, issuer, audience and subject', async () => {
    const principal = await service.verify(token);
    expect(principal.subject).toBeTruthy();
    expect(principal.claims.iss).toBe(process.env.OIDC_ISSUER);
    const audiences = Array.isArray(principal.claims.aud)
      ? principal.claims.aud
      : [principal.claims.aud];
    expect(audiences).toContain(process.env.OIDC_AUDIENCE);
  }, 15_000);
});
