import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailMessage, SmtpConfig, sendSmtp } from './smtp-client';

/** Raised when delivery fails; the message never contains credentials or message bodies. */
export class MailDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MailDeliveryError';
  }
}

export function readSmtpConfig(get: (key: string) => string | undefined): SmtpConfig | null {
  const host = get('SMTP_HOST')?.trim();
  const from = get('MAIL_FROM')?.trim();
  if (!host || !from) return null;
  const secure = get('SMTP_SECURE') === 'true';
  const port = Number(get('SMTP_PORT') ?? (secure ? 465 : 587));
  if (!Number.isInteger(port) || port <= 0 || port > 65535) return null;
  const user = get('SMTP_USER')?.trim() || undefined;
  const password = get('SMTP_PASSWORD') || undefined;
  return {
    host,
    port,
    secure,
    from,
    ...(user ? { user } : {}),
    ...(password ? { password } : {}),
    requireTls: get('SMTP_ALLOW_INSECURE') !== 'true',
  };
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  private smtp(): SmtpConfig | null {
    return readSmtpConfig((key) => this.config.get<string>(key));
  }

  isConfigured(): boolean {
    return this.smtp() !== null;
  }

  assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'سرویس ایمیل (SMTP) تنظیم نشده است؛ ارسال انجام نشد.',
      );
    }
  }

  async send(message: MailMessage): Promise<void> {
    const smtp = this.smtp();
    if (!smtp) throw new MailDeliveryError('SMTP is not configured');
    try {
      await sendSmtp(smtp, message);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      // Only the transport reason is logged; never the recipient body or secrets.
      this.logger.warn(`Mail delivery failed: ${reason.slice(0, 160)}`);
      throw new MailDeliveryError(reason.slice(0, 160));
    }
  }
}
