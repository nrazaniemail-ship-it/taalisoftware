import net from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { buildMimeMessage, sendSmtp } from './smtp-client';

interface Captured { auth?: string; from?: string; to?: string; body?: string }

let server: net.Server | undefined;
afterEach(() => { server?.close(); server = undefined; });

function startFakeSmtp(captured: Captured): Promise<number> {
  return new Promise((resolve) => {
    server = net.createServer((socket) => {
      let buffer = '';
      let inData = false;
      let body = '';
      socket.write('220 fake ESMTP\r\n');
      socket.on('error', () => undefined);
      socket.on('data', (chunk) => {
        buffer += chunk.toString();
        let index = buffer.indexOf('\r\n');
        while (index >= 0) {
          const line = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          if (inData) {
            if (line === '.') { inData = false; captured.body = body; socket.write('250 queued\r\n'); } else body += `${line}\r\n`;
          } else if (line.startsWith('EHLO')) socket.write('250-fake\r\n250-AUTH PLAIN LOGIN\r\n250 8BITMIME\r\n');
          else if (line.startsWith('AUTH PLAIN')) { captured.auth = Buffer.from(line.slice(11), 'base64').toString(); socket.write('235 ok\r\n'); }
          else if (line.startsWith('MAIL FROM')) { captured.from = line; socket.write('250 ok\r\n'); }
          else if (line.startsWith('RCPT TO')) { captured.to = line; socket.write('250 ok\r\n'); }
          else if (line === 'DATA') { inData = true; socket.write('354 go\r\n'); }
          else if (line === 'QUIT') { socket.write('221 bye\r\n'); socket.end(); }
          else socket.write('500 unknown\r\n');
          index = buffer.indexOf('\r\n');
        }
      });
    }).listen(0, '127.0.0.1', () => resolve((server?.address() as net.AddressInfo).port));
  });
}

const message = { to: 'user.one@example.com', subject: 'نام کاربری و رمز موقت', text: 'سلام\n.dot\nرمز: ABCD-2345' };

describe('smtp client', () => {
  it('delivers a UTF-8 message with authentication and dot-stuffing', async () => {
    const captured: Captured = {};
    const port = await startFakeSmtp(captured);
    await sendSmtp({
      host: '127.0.0.1', port, secure: false, user: 'u', password: 'p',
      from: 'noreply@example.com', requireTls: false,
    }, message);
    expect(captured.auth).toBe('\0u\0p');
    expect(captured.to).toContain('user.one@example.com');
    const encoded = (captured.body ?? '').split('\r\n\r\n')[1] ?? '';
    expect(Buffer.from(encoded.replace(/\r\n/g, ''), 'base64').toString('utf8')).toBe('سلام\r\n.dot\r\nرمز: ABCD-2345');
  });

  it('refuses to send or authenticate without TLS by default', async () => {
    const port = await startFakeSmtp({});
    await expect(sendSmtp({
      host: '127.0.0.1', port, secure: false, user: 'u', password: 'p', from: 'a@example.com',
    }, message)).rejects.toThrow(/TLS/);
  });

  it('blocks header and SMTP command injection', () => {
    expect(() => buildMimeMessage('a@example.com', { ...message, to: 'x@y.co>\r\nRCPT TO:<evil@z.co' })).toThrow();
    expect(() => buildMimeMessage('a@example.com', { ...message, subject: 'hi\r\nBcc: x@y.co' })).toThrow();
  });
});
