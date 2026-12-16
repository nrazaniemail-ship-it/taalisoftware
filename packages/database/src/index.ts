import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

const pools = new WeakMap<object, Pool>();

export function createDatabase(connectionString: string) {
  const pool = new Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000 });
  const database = drizzle(pool, { schema });
  pools.set(database, pool);
  return database;
}

export async function closeDatabase(database: object): Promise<void> {
  const pool = pools.get(database);
  if (!pool) return;
  pools.delete(database);
  await pool.end();
}

export * from './schema';
