import { Pool } from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeDatabase, createDatabase, inspectDatabaseTarget } from './index';

describe('database target diagnostics', () => {
  const databases: object[] = [];
  const query = vi.spyOn(Pool.prototype, 'query');

  afterEach(async () => {
    query.mockReset();
    await Promise.all(databases.splice(0).map((database) => closeDatabase(database)));
  });

  it('returns the configured target and reads the database name from its own pool', async () => {
    query.mockImplementation((async () => ({
      rows: [{ database: 'taali' }],
    })) as never);

    const database = createDatabase('postgresql://db-user:secret@db.example.test:5544/taali');
    databases.push(database);

    const diagnostics = await inspectDatabaseTarget(database);
    expect(diagnostics).toEqual({
      configured: {
        host: 'db.example.test',
        port: 5544,
        database: 'taali',
      },
      connected: { database: 'taali' },
      databaseMatches: true,
    });
    expect(JSON.stringify(diagnostics)).not.toContain('secret');
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith('SELECT current_database() AS database');
  });

  it('uses PostgreSQL default port and decodes the database path', async () => {
    query.mockImplementation((async () => ({
      rows: [{ database: 'taali archive' }],
    })) as never);

    const database = createDatabase('postgres://db.example.test/taali%20archive');
    databases.push(database);

    await expect(inspectDatabaseTarget(database)).resolves.toMatchObject({
      configured: {
        host: 'db.example.test',
        port: 5432,
        database: 'taali archive',
      },
      connected: { database: 'taali archive' },
      databaseMatches: true,
    });
  });

  it('normalizes IPv6 host brackets in the returned target', async () => {
    query.mockImplementation((async () => ({
      rows: [{ database: 'taali' }],
    })) as never);

    const database = createDatabase('postgres://[::1]:5433/taali');
    databases.push(database);

    await expect(inspectDatabaseTarget(database)).resolves.toMatchObject({
      configured: { host: '::1', port: 5433, database: 'taali' },
    });
  });

  it('rejects destination overrides in URL query parameters', () => {
    expect(() => createDatabase('postgres://db.example.test/taali?host=other.example.test'))
      .toThrow('PostgreSQL connection target query overrides are not supported');
    expect(query).not.toHaveBeenCalled();
  });

  it('rejects unsupported and malformed connection URLs without exposing credentials', () => {
    expect(() => createDatabase('mysql://user:password@db.example.test/taali'))
      .toThrow('Invalid PostgreSQL connection target');
    expect(() => createDatabase('not-a-url'))
      .toThrow('Invalid PostgreSQL connection target');
  });

  it('rejects a database instance that was not created by this package', async () => {
    await expect(inspectDatabaseTarget({} as ReturnType<typeof createDatabase>))
      .rejects.toThrow('Database pool is not registered');
    expect(query).not.toHaveBeenCalled();
  });

  it('does not expose the original connection string when the diagnostic query fails', async () => {
    query.mockRejectedValue(new Error('connection failed for postgres://user:secret@db.example.test/taali'));

    const database = createDatabase('postgres://user:secret@db.example.test/taali');
    databases.push(database);

    await expect(inspectDatabaseTarget(database))
      .rejects.toThrow('Database diagnostic query failed');
  });

  it('reports a database name mismatch without changing the configured target', async () => {
    query.mockImplementation((async () => ({
      rows: [{ database: 'another_database' }],
    })) as never);

    const database = createDatabase('postgres://db.example.test/taali');
    databases.push(database);

    await expect(inspectDatabaseTarget(database)).resolves.toEqual({
      configured: { host: 'db.example.test', port: 5432, database: 'taali' },
      connected: { database: 'another_database' },
      databaseMatches: false,
    });
  });
});
