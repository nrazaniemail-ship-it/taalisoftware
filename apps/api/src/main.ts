import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import helmet from '@fastify/helmet';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { parseTrustProxy } from './trust-proxy';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: { redact: { paths: ['req.headers.x-owner-bootstrap-secret'], censor: '[REDACTED]' } },
      // Behind Caddy/Nginx set TRUST_PROXY=1 so request.ip is the real client address.
      trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
    }),
  );
  const config = app.get(ConfigService);
  await app.register(helmet);
  if (process.env.NODE_ENV === 'production' && !process.env.TRUST_PROXY) {
    console.warn('TRUST_PROXY is not set: behind a reverse proxy every client will share one IP for rate limiting.');
  }
  const origins = (config.get<string>('CORS_ORIGINS') ?? '')
    .split(',').map((v) => v.trim()).filter(Boolean);
  app.enableCors({ origin: origins.length ? origins : false, credentials: false });
  app.setGlobalPrefix((config.get<string>('API_PREFIX') ?? 'api/v1').replace(/^\/+/, ''));
  app.enableShutdownHooks();
  await app.listen(Number(config.get<string>('PORT') ?? 3000), '0.0.0.0');
}
void bootstrap();
