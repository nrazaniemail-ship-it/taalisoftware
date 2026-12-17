import { Body, Controller, HttpException, HttpStatus, Post, UnauthorizedException } from '@nestjs/common';
import { FirebaseAuthenticationService } from './firebase-authentication.service';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 8;
const LOGIN_BUCKET_LIMIT = 10_000;

type LoginBucket = { failures: number; expiresAt: number };

// Process-local defense in depth. A shared limiter requires a shared store;
// no Redis resource or production database migration is introduced here.
class LoginAttemptLimiter {
  private readonly buckets = new Map<string, LoginBucket>();

  assertAllowed(username: string): void {
    const key = username.toLowerCase();
    const bucket = this.buckets.get(key);
    const now = Date.now();
    if (!bucket || bucket.expiresAt <= now) {
      if (bucket) this.buckets.delete(key);
      return;
    }
    if (bucket.failures >= LOGIN_MAX_FAILURES) {
      throw new HttpException('Too many login attempts. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  recordFailure(username: string): void {
    const key = username.toLowerCase();
    const now = Date.now();
    const existing = this.buckets.get(key);
    if (!existing || existing.expiresAt <= now) {
      this.prune(now);
      this.buckets.set(key, { failures: 1, expiresAt: now + LOGIN_WINDOW_MS });
      return;
    }
    existing.failures += 1;
  }

  reset(username: string): void {
    this.buckets.delete(username.toLowerCase());
  }

  private prune(now: number): void {
    for (const [key, value] of this.buckets) {
      if (value.expiresAt <= now) this.buckets.delete(key);
    }
    if (this.buckets.size >= LOGIN_BUCKET_LIMIT) {
      const oldest = this.buckets.keys().next();
      if (!oldest.done) this.buckets.delete(oldest.value);
    }
  }
}

@Controller('auth')
export class AuthController {
  private readonly loginAttempts = new LoginAttemptLimiter();

  constructor(private readonly firebase: FirebaseAuthenticationService) {}

  @Post('login')
  async login(@Body() body: unknown) {
    if (!body || typeof body !== 'object') throw new UnauthorizedException('Invalid username or password');
    const input = body as Record<string, unknown>;
    const username = typeof input.username === 'string' ? input.username.trim() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    if (!/^[a-zA-Z0-9._@+-]{3,32}$/.test(username) || password.length < 1 || password.length > 256) {
      throw new UnauthorizedException('Invalid username or password');
    }

    this.loginAttempts.assertAllowed(username);
    try {
      const result = await this.firebase.signInWithUsername(username, password);
      this.loginAttempts.reset(username);
      return { data: result };
    } catch (error) {
      if (error instanceof UnauthorizedException) this.loginAttempts.recordFailure(username);
      throw error;
    }
  }

  @Post('refresh')
  async refresh(@Body() body: unknown) {
    if (!body || typeof body !== 'object') throw new UnauthorizedException('Session expired');
    const refreshToken = (body as Record<string, unknown>).refreshToken;
    if (typeof refreshToken !== 'string' || refreshToken.length < 20 || refreshToken.length > 4096) {
      throw new UnauthorizedException('Session expired');
    }
    return { data: await this.firebase.refresh(refreshToken) };
  }

  @Post('logout')
  logout() {
    // Firebase refresh-token revocation requires privileged account-management credentials.
    // The browser clears its session; API access tokens expire naturally.
    return { data: { signedOut: true } };
  }
}
