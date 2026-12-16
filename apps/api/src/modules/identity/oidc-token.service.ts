import { createRemoteJWKSet, jwtVerify, JWTPayload } from 'jose';

export interface OidcOptions {
  issuer: string;
  audience: string;
  jwksUri: string;
}
export interface AuthenticatedPrincipal {
  subject: string;
  email?: string;
  name?: string;
  claims: JWTPayload;
}

export class OidcTokenService {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  constructor(private readonly options: OidcOptions) {
    this.jwks = createRemoteJWKSet(new URL(options.jwksUri));
  }

  async verify(token: string): Promise<AuthenticatedPrincipal> {
    const { payload } = await jwtVerify(token, this.jwks, {
      issuer: this.options.issuer,
      audience: this.options.audience,
      algorithms: ['RS256', 'ES256'],
    });
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      throw new Error('OIDC token must contain a subject (sub) claim');
    }
    const email = typeof payload.email === 'string' ? payload.email : undefined;
    const name = typeof payload.name === 'string' ? payload.name : undefined;
    return { subject: payload.sub, ...(email ? { email } : {}), ...(name ? { name } : {}), claims: payload };
  }
}
