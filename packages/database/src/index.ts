import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type DatabaseTarget = {
  host: string;
  port: number;
  database: string;
};

export type DatabaseDiagnostics = {
  configured: DatabaseTarget;
  connected: {
    database: string;
  };
  databaseMatches: boolean;
};

type DatabasePoolContext = {
  pool: Pool;
  target: DatabaseTarget;
};

const pools = new WeakMap<object, DatabasePoolContext>();

function parseDatabaseTarget(connectionString: string): DatabaseTarget {
  let url: URL;

  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('Invalid PostgreSQL connection target');
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error('Invalid PostgreSQL connection target');
  }

  const destinationOverrides = new Set(['host', 'port', 'database']);
  if ([...url.searchParams.keys()].some((key) => destinationOverrides.has(key.toLowerCase()))) {
    throw new Error('PostgreSQL connection target query overrides are not supported');
  }

  const host = url.hostname.startsWith('[') && url.hostname.endsWith(']')
    ? url.hostname.slice(1, -1)
    : url.hostname;
  const port = url.port ? Number(url.port) : 5432;

  let database: string;
  try {
    database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  } catch {
    throw new Error('Invalid PostgreSQL connection target');
  }

  if (!host || !Number.isInteger(port) || port < 1 || port > 65_535 || !database) {
    throw new Error('Invalid PostgreSQL connection target');
  }

  return { host, port, database };
}

export function createDatabase(connectionString: string) {
  const target = parseDatabaseTarget(connectionString);
  const pool = new Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000 });
  const database = drizzle(pool, { schema });
  pools.set(database, { pool, target });
  return database;
}

export type DatabaseInstance = ReturnType<typeof createDatabase>;

export async function inspectDatabaseTarget(
  database: DatabaseInstance,
): Promise<DatabaseDiagnostics> {
  const context = pools.get(database);

  if (!context) {
    throw new Error('Database pool is not registered');
  }

  let connectedDatabase: string | undefined;
  try {
    const result = await context.pool.query<{ database: string }>(
      'SELECT current_database() AS database',
    );
    connectedDatabase = result.rows[0]?.database;
  } catch {
    throw new Error('Database diagnostic query failed');
  }

  if (!connectedDatabase) {
    throw new Error('Database diagnostic query returned no database name');
  }

  return {
    configured: { ...context.target },
    connected: { database: connectedDatabase },
    databaseMatches: connectedDatabase === context.target.database,
  };
}

export async function closeDatabase(database: object): Promise<void> {
  const context = pools.get(database);
  if (!context) return;
  pools.delete(database);
  await context.pool.end();
}

export * from './schema';
