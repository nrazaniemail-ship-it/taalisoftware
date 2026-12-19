import { randomUUID } from 'node:crypto';
import net from 'node:net';
import tls from 'node:tls';

/**
 * Minimal, dependency-free SMTP submission client (RFC 5321/4954/3207).
 * Supports implicit TLS (port 465) and STARTTLS (port 587), AUTH PLAIN/LOGIN,
 * UTF-8 subjects (RFC 2047) and base64 bodies. It is intentionally small so the
 * mail transport can later be swapped for nodemailer behind the same interface.
 */
export interface SmtpConfig {
  host: string;
  port: number;
  /** true = implicit TLS from the first byte (usually port 465). */
  secure: boolean;
  user?: string;
  password?: string;
  from: string;
  /** Refuse to authenticate or send over an unencrypted channel. Default true. */
  requireTls?: boolean;
  rejectUnauthorized?: boolean;
  timeoutMs?: number;
  heloName?: string;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export class SmtpError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
    this.name = 'SmtpError';
  }
}

const ADDRESS = /^[^\s<>()[\],;:\\"@\r\n]+@[^\s<>()[\],;:\\"@\r\n]+\.[^\s<>()[\],;:\\"@\r\n]+$/;

export function assertMailAddress(address: string): string {
  const value = address.trim();
  if (value.length > 320 || !ADDRESS.test(value)) {
    throw new SmtpError('Invalid e-mail address');
  }
  return value;
}

function encodeHeader(value: string): string {
  if (/[\r\n]/.test(value)) throw new SmtpError('Invalid header value');
  // eslint-disable-next-line no-control-regex
  if (/^[\x20-\x7e]*$/.test(value)) return value;
  return `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}

function wrapBase64(buffer: Buffer): string {
  const encoded = buffer.toString('base64');
  return (encoded.match(/.{1,76}/g) ?? []).join('\r\n');
}

export function buildMimeMessage(
  from: string,
  message: MailMessage,
  now: Date = new Date(),
  messageId: string = `${randomUUID()}@nejat.local`,
): string {
  const fromAddress = assertMailAddress(from);
  const toAddress = assertMailAddress(message.to);
  const headers = [
    `From: ${fromAddress}`,
    `To: ${toAddress}`,
    `Subject: ${encodeHeader(message.subject)}`,
    `Date: ${now.toUTCString()}`,
    `Message-ID: <${messageId}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    'Auto-Submitted: auto-generated',
  ];
  const body = wrapBase64(Buffer.from(message.text.replace(/\r?\n/g, '\r\n'), 'utf8'));
  return `${headers.join('\r\n')}\r\n\r\n${body}\r\n`;
}

interface Reply {
  code: number;
  lines: string[];
}

class SmtpConnection {
  private buffer = '';
  private readonly replies: Reply[] = [];
  private pending: Array<{ resolve: (reply: Reply) => void; reject: (error: Error) => void }> = [];
  private failure: Error | null = null;
  private partial: string[] = [];

  constructor(private socket: net.Socket, private readonly timeoutMs: number) {
    this.attach(socket);
  }

  private attach(socket: net.Socket): void {
    socket.setEncoding('utf8');
    socket.setTimeout(this.timeoutMs, () => this.fail(new SmtpError('SMTP connection timed out')));
    socket.on('data', (chunk: string) => this.onData(chunk));
    socket.on('error', (error) => this.fail(new SmtpError(`SMTP connection error: ${error.message}`)));
    socket.on('close', () => this.fail(new SmtpError('SMTP connection closed unexpectedly')));
  }

  private fail(error: Error): void {
    if (this.failure) return;
    this.failure = error;
    for (const waiter of this.pending.splice(0)) waiter.reject(error);
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    let index = this.buffer.indexOf('\r\n');
    while (index >= 0) {
      const line = this.buffer.slice(0, index);
      this.buffer = this.buffer.slice(index + 2);
      const match = /^(\d{3})([ -])(.*)$/.exec(line);
      if (match) {
        this.partial.push(match[3] ?? '');
        if (match[2] === ' ') {
          const reply: Reply = { code: Number(match[1]), lines: this.partial };
          this.partial = [];
          const waiter = this.pending.shift();
          if (waiter) waiter.resolve(reply);
          else this.replies.push(reply);
        }
      }
      index = this.buffer.indexOf('\r\n');
    }
  }

  read(): Promise<Reply> {
    const queued = this.replies.shift();
    if (queued) return Promise.resolve(queued);
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => this.pending.push({ resolve, reject }));
  }

  write(data: string): void {
    if (this.failure) throw this.failure;
    this.socket.write(data);
  }

  async command(line: string, expected: number[]): Promise<Reply> {
    this.write(`${line}\r\n`);
    return this.expect(expected);
  }

  async expect(expected: number[]): Promise<Reply> {
    const reply = await this.read();
    if (!expected.includes(reply.code)) {
      throw new SmtpError(`Unexpected SMTP reply ${reply.code}`, reply.code);
    }
    return reply;
  }

  upgrade(options: tls.ConnectionOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket.removeAllListeners('data');
      this.socket.removeAllListeners('close');
      this.socket.removeAllListeners('error');
      this.socket.setTimeout(0);
      const secured = tls.connect({ ...options, socket: this.socket }, () => resolve());
      secured.once('error', (error) => reject(new SmtpError(`STARTTLS failed: ${error.message}`)));
      this.socket = secured;
      this.buffer = '';
      this.partial = [];
      this.attach(secured);
    });
  }

  get encrypted(): boolean {
    return this.socket instanceof tls.TLSSocket;
  }

  destroy(): void {
    this.socket.destroy();
  }
}

function openSocket(config: SmtpConfig, timeoutMs: number): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    const onError = (error: Error) => reject(new SmtpError(`SMTP connect failed: ${error.message}`));
    if (config.secure) {
      const socket = tls.connect({
        host: config.host,
        port: config.port,
        servername: net.isIP(config.host) ? undefined : config.host,
        rejectUnauthorized: config.rejectUnauthorized !== false,
      }, () => { socket.off('error', onError); resolve(socket); });
      socket.once('error', onError);
      socket.setTimeout(timeoutMs, () => socket.destroy(new Error('timeout')));
    } else {
      const socket = net.connect({ host: config.host, port: config.port }, () => {
        socket.off('error', onError);
        resolve(socket);
      });
      socket.once('error', onError);
      socket.setTimeout(timeoutMs, () => socket.destroy(new Error('timeout')));
    }
  });
}

export async function sendSmtp(config: SmtpConfig, message: MailMessage): Promise<void> {
  const timeoutMs = config.timeoutMs ?? 20_000;
  const requireTls = config.requireTls !== false;
  const heloName = config.heloName ?? 'nejat.local';
  const mime = buildMimeMessage(config.from, message);
  const fromAddress = assertMailAddress(config.from);
  const toAddress = assertMailAddress(message.to);

  const connection = new SmtpConnection(await openSocket(config, timeoutMs), timeoutMs);
  try {
    await connection.expect([220]);
    let ehlo = await connection.command(`EHLO ${heloName}`, [250]);

    if (!connection.encrypted) {
      const starttls = ehlo.lines.some((line) => /^STARTTLS$/i.test(line.trim()));
      if (starttls) {
        await connection.command('STARTTLS', [220]);
        await connection.upgrade({
          servername: net.isIP(config.host) ? undefined : config.host,
          rejectUnauthorized: config.rejectUnauthorized !== false,
        });
        ehlo = await connection.command(`EHLO ${heloName}`, [250]);
      } else if (requireTls) {
        throw new SmtpError('SMTP server does not offer TLS; refusing to send');
      }
    }

    if (config.user && config.password) {
      if (requireTls && !connection.encrypted) {
        throw new SmtpError('Refusing to authenticate over an unencrypted channel');
      }
      const mechanisms = ehlo.lines
        .map((line) => /^AUTH\s+(.*)$/i.exec(line.trim())?.[1]?.toUpperCase().split(/\s+/) ?? [])
        .flat();
      if (mechanisms.includes('PLAIN') || mechanisms.length === 0) {
        const token = Buffer.from(`\0${config.user}\0${config.password}`, 'utf8').toString('base64');
        await connection.command(`AUTH PLAIN ${token}`, [235]);
      } else if (mechanisms.includes('LOGIN')) {
        await connection.command('AUTH LOGIN', [334]);
        await connection.command(Buffer.from(config.user, 'utf8').toString('base64'), [334]);
        await connection.command(Buffer.from(config.password, 'utf8').toString('base64'), [235]);
      } else {
        throw new SmtpError('No supported SMTP authentication mechanism');
      }
    }

    await connection.command(`MAIL FROM:<${fromAddress}>`, [250]);
    await connection.command(`RCPT TO:<${toAddress}>`, [250, 251]);
    await connection.command('DATA', [354]);
    const stuffed = mime.replace(/^\./gm, '..');
    connection.write(`${stuffed}.\r\n`);
    await connection.expect([250]);
    try { await connection.command('QUIT', [221]); } catch { /* server may close first */ }
  } finally {
    connection.destroy();
  }
}
