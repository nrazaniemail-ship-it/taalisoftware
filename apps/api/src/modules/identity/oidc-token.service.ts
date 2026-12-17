import { createRemoteJWKSet, importX509, jwtVerify, JWTPayload } from 'jose';

export interface OidcOptions {
  issuer: string;
  audience: string;
  jwksUri: string;
  requireVerifiedEmail?: boolean;
}
export interface AuthenticatedPrincipal {
  subject: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
  userId?: string;
  username?: string | null;
  fullName?: string;
  claims: JWTPayload;
}

export function assertEmailVerification(payload: JWTPayload, required = false): void {
  if (required && payload.email_verified !== true) {
    throw new Error('A verified email address is required');
  }
}

const FIREBASE_CERT_MAX_AGE_FALLBACK_MS = 60 * 60 * 1000;

export class OidcTokenService {
  private readonly jwks?: ReturnType<typeof createRemoteJWKSet>;
  private firebaseCertificates: Record<string, string> | null = null;
  private firebaseCertificatesExpireAt = 0;

  constructor(private readonly options: OidcOptions) {
    if (!options.jwksUri.includes('/metadata/x509/')) {
      this.jwks = createRemoteJWKSet(new URL(options.jwksUri));
    }
  }

  private async firebaseSigningKey(protectedHeader: { alg?: string; kid?: string }) {
    if (protectedHeader.alg !== 'RS256' || typeof protectedHeader.kid !== 'string') {
      throw new Error('Invalid Firebase signing key header');
    }

    if (!this.firebaseCertificates || Date.now() >= this.firebaseCertificatesExpireAt) {
      const response = await fetch(this.options.jwksUri, { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error('Unable to retrieve Firebase public certificates');
      const certificates = await response.json() as Record<string, string>;
      if (!certificates || typeof certificates !== 'object' || Array.isArray(certificates)) {
        throw new Error('Invalid Firebase public certificate response');
      }
      const cacheControl = response.headers.get('cache-control') ?? '';
      const maxAge = cacheControl.match(/max-age=(\d+)/i);
      const ttl = maxAge ? Number(maxAge[1]) * 1000 : FIREBASE_CERT_MAX_AGE_FALLBACK_MS;
      this.firebaseCertificates = certificates;
      this.firebaseCertificatesExpireAt = Date.now() + Math.max(60_000, ttl);
    }

    const certificate = this.firebaseCertificates[protectedHeader.kid];
    if (!certificate) throw new Error('Unknown Firebase signing key');
    return importX509(certificate, 'RS256');
  }

  async verify(token: string): Promise<AuthenticatedPrincipal> {
    const isFirebase = this.options.issuer.startsWith('https://securetoken.google.com/');
    const keyResolver = isFirebase
      ? async (header: { alg?: string; kid?: string }) => this.firebaseSigningKey(header)
      : this.jwks;
    if (!keyResolver) throw new Error('Token verification key source is not configured');

    const { payload } = await jwtVerify(token, keyResolver, {
      issuer: this.options.issuer,
      audience: this.options.audience,
      algorithms: isFirebase ? ['RS256'] : ['RS256', 'ES256'],
      ...(isFirebase ? { requiredClaims: ['exp', 'iat', 'auth_time', 'sub'] } : {}),
    });

    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      throw new Error('OIDC token must contain a subject (sub) claim');
    }
    if (isFirebase) {
      const now = Math.floor(Date.now() / 1000);
      if (typeof payload.iat !== 'number' || payload.iat > now + 60) {
        throw new Error('Firebase token has an invalid issued-at time');
      }
      if (typeof payload.auth_time !== 'number' || payload.auth_time > now) {
        throw new Error('Firebase token has an invalid authentication time');
      }
    }

    assertEmailVerification(payload, this.options.requireVerifiedEmail);
    const email = typeof payload.email === 'string' ? payload.email : undefined;
    const name = typeof payload.name === 'string' ? payload.name : undefined;
    return {
      subject: payload.sub,
      ...(email ? { email } : {}),
      emailVerified: payload.email_verified === true,
      ...(name ? { name } : {}),
      claims: payload,
    };
  }
}
