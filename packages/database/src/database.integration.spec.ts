import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { migrationChecksum, migrationVersion } from './migration-utils';

const databaseUrl = process.env.DATABASE_URL;
const integration = describe.skipIf(!databaseUrl);

integration('PostgreSQL baseline migration integration', () => {
  let pool: Pool;

  beforeAll(() => {
    pool = new Pool({ connectionString: databaseUrl, max: 1, connectionTimeoutMillis: 5_000 });
  });

  afterAll(async () => {
    await pool?.end();
  });

  it('has all six baseline migrations recorded with matching checksums', async () => {
    const directory = resolve(__dirname, '../migrations');
    const names = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
    const applied = await pool!.query<{ version: string; checksum: string }>(
      'SELECT version, checksum FROM taali.backend_migration_history ORDER BY version',
    );
    const byVersion = new Map(applied.rows.map((row) => [row.version, row.checksum]));

    expect(names).toHaveLength(6);
    for (const name of names) {
      const version = migrationVersion(name);
      const sql = await readFile(join(directory, name), 'utf8');
      expect(byVersion.get(version)).toBe(migrationChecksum(sql));
    }
  }, 15_000);

  it('has the required tenant and identity tables in the taali schema', async () => {
    const result = await pool!.query<{ table_name: string }>(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'taali'
        AND table_name IN ('organizations', 'users', 'organization_memberships', 'projects', 'assessments')
    `);
    expect(new Set(result.rows.map((row) => row.table_name))).toEqual(new Set([
      'organizations', 'users', 'organization_memberships', 'projects', 'assessments',
    ]));
  }, 10_000);
});
