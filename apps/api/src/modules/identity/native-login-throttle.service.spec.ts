import { createHmac } from 'node:crypto';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';

import { NativeLoginThrottleService } from './native-login-throttle.service';

const SECRET = 'test-native-auth-rate-limit-secret-32-bytes';
const EMAIL = ' User@Example.com ';
const IP = '203.0.113.42';

function identifierHash(value: string): string {
  return createHmac('sha256', SECRET)
    .update(value)
    .digest('hex');
}

describe('NativeLoginThrottleService.clear', () => {
  it('clears the email throttle while preserving the IP throttle', async () => {
    const emailHash = identifierHash('email:user@example.com');
    const ipHash = identifierHash(`ip:${IP}`);

    // Simulated throttle table containing both identifiers.
    const throttleRows = new Set([emailHash, ipHash]);
    const dialect = new PgDialect();

    const execute = vi.fn(async (query: SQL) => {
      const compiled = dialect.sqlToQuery(query);

      expect(compiled.sql).toMatch(
        /DELETE FROM taali\\.auth_login_throttles\\s+WHERE identifier_hash = \\$1/,
      );

      const targetHash = String(compiled.params[0]);
      throttleRows.delete(targetHash);

      return { rows: [] };
    });

    const db = { execute };
    const config = {
      get: vi.fn().mockReturnValue(SECRET),
    };

    const service = new NativeLoginThrottleService(
      db as never,
      config as never,
    );

    await service.clear(EMAIL);

    expect(execute).toHaveBeenCalledOnce();
    expect(throttleRows.has(emailHash)).toBe(false);
    expect(throttleRows.has(ipHash)).toBe(true);
  });
});
