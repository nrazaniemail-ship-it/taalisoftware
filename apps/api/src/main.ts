import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import helmet from '@fastify/helmet';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: { redact: { paths: ['req.headers.x-owner-bootstrap-secret'], censor: '[REDACTED]' } },
      trustProxy: false,
    }),
  );
  const config = app.get(ConfigService);
  await app.register(helmet);
  const origins = (config.get<string>('CORS_ORIGINS') ?? '')
    .split(',').map((v) => v.trim()).filter(Boolean);
  app.enableCors({ origin: origins.length ? origins : false, credentials: false });
  app.setGlobalPrefix((config.get<string>('API_PREFIX') ?? 'api/v1').replace(/^\/+/, ''));
  app.enableShutdownHooks();
  await app.listen(Number(config.get<string>('PORT') ?? 3000), '0.0.0.0');
}
void bootstrap();
