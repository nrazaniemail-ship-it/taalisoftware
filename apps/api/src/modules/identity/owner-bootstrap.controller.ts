import {
  Controller, HttpCode, HttpStatus, Post, Headers, Req, UnauthorizedException,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { OwnerBootstrapService } from './owner-bootstrap.service';

const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

type FailureBucket = { count: number; expiresAt: number };

@Controller('auth/owner')
export class OwnerBootstrapController {
  private readonly failures = new Map<string, FailureBucket>();

  constructor(private readonly ownerBootstrap: OwnerBootstrapService) {}

  @Post('bootstrap')
  @HttpCode(HttpStatus.OK)
  async bootstrap(
    @Headers('x-owner-bootstrap-secret') secret: string | undefined,
    @Req() request: FastifyRequest,
  ) {
    const key = request.ip || 'unknown';
    const bucket = this.failures.get(key);
    const now = Date.now();
    if (bucket && bucket.expiresAt > now && bucket.count >= MAX_FAILURES) {
      throw new UnauthorizedException('Recovery temporarily unavailable');
    }
    try {
      const data = await this.ownerBootstrap.bootstrap(secret);
      this.failures.delete(key);
      return { data };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        const current = this.failures.get(key);
        if (!current || current.expiresAt <= now) {
          this.prune(now);
          this.failures.set(key, { count: 1, expiresAt: now + FAILURE_WINDOW_MS });
        } else {
          current.count += 1;
        }
      }
      throw error;
    }
  }

  @Post('credentials')
  @HttpCode(HttpStatus.OK)
  async credentials(
    @Headers('x-owner-bootstrap-secret') secret: string | undefined,
    @Req() request: FastifyRequest,
  ) {
    const key = request.ip || 'unknown';
    const bucket = this.failures.get(key);
    const now = Date.now();
    if (bucket && bucket.expiresAt > now && bucket.count >= MAX_FAILURES) {
      throw new UnauthorizedException('Recovery temporarily unavailable');
    }
    try {
      const data = await this.ownerBootstrap.issueOwnerCredentials(secret, request.ip);
      this.failures.delete(key);
      return { data };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        const current = this.failures.get(key);
        if (!current || current.expiresAt <= now) {
          this.prune(now);
          this.failures.set(key, { count: 1, expiresAt: now + FAILURE_WINDOW_MS });
        } else {
          current.count += 1;
        }
      }
      throw error;
    }
  }

  private prune(now: number): void {
    for (const [key, value] of this.failures) {
      if (value.expiresAt <= now) this.failures.delete(key);
    }
    if (this.failures.size >= 5_000) {
      const oldest = this.failures.keys().next();
      if (!oldest.done) this.failures.delete(oldest.value);
    }
  }
}
