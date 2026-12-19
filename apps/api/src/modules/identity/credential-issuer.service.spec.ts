import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { MailDeliveryError } from '../mail/mail.service';
import { CredentialIssuerService } from './credential-issuer.service';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const ACTOR_ID = '22222222-2222-4222-8222-222222222222';

function harness(options: { mailFails?: boolean; configured?: boolean } = {}) {
  const executed: string[] = [];
  const txExecuted: string[] = [];
  const render = (query: unknown): string => JSON.stringify(query);
  const db = {
    execute: vi.fn(async (query: unknown) => {
      const text = render(query);
      executed.push(text);
      if (text.includes('FROM taali.users WHERE id')) {
        return { rows: [{ id: USER_ID, email: 'Karim@Example.com', full_name: 'کریم', status: 'active' }] };
      }
      return { rows: [] };
    }),
    transaction: vi.fn(async (callback: (tx: { execute: (q: unknown) => Promise<unknown> }) => Promise<void>) => {
      await callback({ execute: async (query: unknown) => { txExecuted.push(render(query)); return { rows: [] }; } });
    }),
  };
  const sent: Array<{ to: string; subject: string; text: string }> = [];
  const mail = {
    assertConfigured: vi.fn(() => {
      if (options.configured === false) throw new ServiceUnavailableException('no smtp');
    }),
    send: vi.fn(async (message: { to: string; subject: string; text: string }) => {
      if (options.mailFails) throw new MailDeliveryError('connection refused');
      sent.push(message);
    }),
  };
  const passwords = { hashPassword: vi.fn(async () => '$argon2id$stub') };
  const config = { get: vi.fn((key: string) => (key === 'APP_BASE_URL' ? 'https://app.example.test' : undefined)) };
  const service = new CredentialIssuerService(db as never, passwords as never, mail as never, config as never);
  return { service, db, mail, passwords, sent, executed, txExecuted };
}

describe('CredentialIssuerService', () => {
  it('emails the password, stores only its hash and revokes old sessions', async () => {
    const h = harness();
    const result = await h.service.issue(USER_ID, ACTOR_ID, '203.0.113.9');
    expect(result.emailStatus).toBe('sent');
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0]?.to).toBe('karim@example.com');
    const password = /رمز موقت: \u200e([A-Za-z0-9-]{19})/.exec(h.sent[0]?.text ?? '')?.[1];
    expect(password).toBeTruthy();
    expect(h.passwords.hashPassword).toHaveBeenCalledWith(password);
    const everything = [...h.executed, ...h.txExecuted].join('\n');
    expect(everything).not.toContain(password as string);
    expect(h.txExecuted.join('\n')).toContain('auth_sessions');
    expect(h.txExecuted.join('\n')).toContain('auth.credentials.issued');
  });

  it('leaves the existing credential untouched when e-mail delivery fails', async () => {
    const h = harness({ mailFails: true });
    await expect(h.service.issue(USER_ID, ACTOR_ID)).rejects.toThrow(ServiceUnavailableException);
    expect(h.db.transaction).not.toHaveBeenCalled();
    expect(h.executed.join('\n')).toContain("'failed'");
  });

  it('does nothing at all when SMTP is not configured', async () => {
    const h = harness({ configured: false });
    await expect(h.service.issue(USER_ID, ACTOR_ID)).rejects.toThrow(ServiceUnavailableException);
    expect(h.db.execute).not.toHaveBeenCalled();
    expect(h.passwords.hashPassword).not.toHaveBeenCalled();
  });
});
