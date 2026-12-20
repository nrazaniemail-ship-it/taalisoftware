/**
 * Usage (run on the server, never commit the password):
 *   DATABASE_URL=... OWNER_EMAIL=you@example.com pnpm --filter @taali/api owner:set-credentials [--no-force-change]
 * The password is read from OWNER_PASSWORD or typed at a hidden prompt.
 */
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { closeDatabase, createDatabase } from '@taali/database';
import { setOwnerCredentials } from '../modules/identity/owner-credentials';
import { PasswordHasherService } from '../modules/identity/password-hasher.service';

function ask(question: string): Promise<string> {
  let muted = false;
  const output = new Writable({ write(chunk, _enc, cb) { if (!muted) process.stdout.write(chunk); cb(); } });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer); });
    muted = true;
  });
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  const email = process.env.OWNER_EMAIL?.trim() || 'n.razaniemail@gmail.com';
  let password = process.env.OWNER_PASSWORD;
  if (!password) {
    password = await ask(`رمز ورود مالک (${email}): `);
    if (password !== await ask('تکرار رمز: ')) throw new Error('رمزها یکسان نیستند.');
  }
  const db = createDatabase(url);
  try {
    const result = await setOwnerCredentials(db as unknown as NodePgDatabase, new PasswordHasherService(), {
      email, password, forceChange: !process.argv.includes('--no-force-change'),
    });
    console.log(`OK: ${result.email} (${result.forceChange ? 'اولین ورود تغییر رمز می‌خواهد' : 'رمز نهایی'})`);
  } finally {
    await closeDatabase(db);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'failed');
  process.exitCode = 1;
});
