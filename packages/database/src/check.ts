import { Pool } from 'pg';

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const result = await pool.query<{ database: string; has_taali_schema: boolean; has_migration_history: boolean }>(`
      SELECT current_database() AS database,
        EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name='taali') AS has_taali_schema,
        to_regclass('taali.backend_migration_history') IS NOT NULL AS has_migration_history
    `);
    const status = result.rows[0];
    console.log(status);
    if (!status?.has_taali_schema) throw new Error('Schema taali is missing; run migrations first');
    if (!status.has_migration_history) throw new Error('Backend migration history is missing; run backend migrations');
  } finally {
    await pool.end();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
