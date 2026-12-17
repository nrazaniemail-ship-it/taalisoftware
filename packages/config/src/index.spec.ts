import { describe, expect, it } from 'vitest';
import { parseEnvironment } from './index';

describe('environment configuration', () => {
  const valid = {
    NODE_ENV: 'test',
    PORT: '3100',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/taali',
    OIDC_ISSUER: 'http://localhost:8080/realms/taali',
    OIDC_AUDIENCE: 'taali-api',
    OIDC_JWKS_URI: 'http://localhost:8080/realms/taali/protocol/openid-connect/certs',
    API_PREFIX: 'api/v1',
  };

  it('parses required values and preserves additional application settings', () => {
    const parsed = parseEnvironment(valid);
    expect(parsed.PORT).toBe(3100);
    expect(parsed.API_PREFIX).toBe('api/v1');
  });

  it('rejects missing database and OIDC configuration', () => {
    expect(() => parseEnvironment({ NODE_ENV: 'test' })).toThrow();
  });

  it('rejects unsupported runtime environments', () => {
    expect(() => parseEnvironment({ ...valid, NODE_ENV: 'staging' })).toThrow();
  });
});
