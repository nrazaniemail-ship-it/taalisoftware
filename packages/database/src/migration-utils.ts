import { createHash } from 'node:crypto';

const MIGRATION_FILE = /^\d{4}_[a-z0-9_]+\.sql$/;

export function migrationVersion(fileName: string): string {
  if (!MIGRATION_FILE.test(fileName)) {
    throw new Error(`Invalid migration filename: ${fileName}`);
  }
  return fileName.slice(0, -4);
}

export function migrationChecksum(sql: string): string {
  return createHash('sha256').update(sql, 'utf8').digest('hex');
}

export function migrationBody(sql: string): string {
  const hasBegin = /^\s*BEGIN\s*;/i.test(sql);
  const hasCommit = /\bCOMMIT\s*;\s*$/i.test(sql);
  if (!hasBegin || !hasCommit) {
    throw new Error('Migration must have an explicit BEGIN; and COMMIT; boundary');
  }
  return sql.replace(/^\s*BEGIN\s*;\s*/i, '').replace(/\s*COMMIT\s*;\s*$/i, '');
}
