import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import type { FastifyInstance } from 'fastify';
import helmet from '@fastify/helmet';
import type { DatabaseInstance } from '@taali/database';
import { AppModule } from '../app.module';
import { DATABASE } from '../infrastructure/database/database.module';
import { PasswordHasherService } from '../modules/identity/password-hasher.service';

export interface NativeAuthE2eHarness {
  app: NestFastifyApplication;
  fastify: FastifyInstance;
  database: DatabaseInstance;
  passwords: PasswordHasherService;
}

export async function createNativeAuthE2eHarness(): Promise<NativeAuthE2eHarness> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: false, trustProxy: false }),
  );

  await app.register(helmet);
  app.setGlobalPrefix('api/v1');
  await app.init();

  const fastify = app.getHttpAdapter().getInstance();
  await fastify.ready();

  return {
    app,
    fastify,
    database: app.get<DatabaseInstance>(DATABASE),
    passwords: app.get(PasswordHasherService),
  };
}
