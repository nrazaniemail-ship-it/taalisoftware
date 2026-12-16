import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Pool, PoolClient } from 'pg';
import { migrationBody, migrationChecksum, migrationVersion } from './migration-utils';

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required');
  const pool = new Pool({ connectionString, max: 1 });
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    // Serialize migration runners so two application instances cannot race.
    await client.query('SELECT pg_advisory_lock(hashtext($1))', ['taali:backend:migrations']);
    await client.query('CREATE SCHEMA IF NOT EXISTS taali');
    await client.query(`CREATE TABLE IF NOT EXISTS taali.backend_migration_history (
      version varchar(100) PRIMARY KEY,
      checksum varchar(64) NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);

    const directory = resolve(__dirname, '../migrations');
    const names = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
    for (const name of names) {
      const version = migrationVersion(name);
      const sql = await readFile(join(directory, name), 'utf8');
      const checksum = migrationChecksum(sql);
      const prior = await client.query<{ checksum: string }>(
        'SELECT checksum FROM taali.backend_migration_history WHERE version = $1', [version],
      );
      if (prior.rowCount) {
        if (prior.rows[0]?.checksum !== checksum) {
          throw new Error(`Applied migration modified: ${name}`);
        }
        console.log(`skip ${name}`);
        continue;
      }
      console.log(`apply ${name}`);
      // Keep the migration and its checksum record in one transaction.
      await client.query('BEGIN');
      try {
        await client.query(migrationBody(sql));
        await client.query(
          'INSERT INTO taali.backend_migration_history(version, checksum) VALUES ($1, $2)',
          [version, checksum],
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
    console.log('Baseline migrations completed.');
  } finally {
    if (client) {
      try {
        await client.query('SELECT pg_advisory_unlock(hashtext($1))', ['taali:backend:migrations']);
      } finally {
        client.release();
      }
    }
    await pool.end();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
