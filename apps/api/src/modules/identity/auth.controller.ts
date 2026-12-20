import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Post,
  Req,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { FirebaseAuthenticationService } from './firebase-authentication.service';
import { NativeAuthenticationService } from './native-authentication.service';
import { NativeLoginThrottleService } from './native-login-throttle.service';
import { PasswordRecoveryService } from './password-recovery.service';
import { MfaService } from './mfa.service';
import {
  AccessTokenGuard,
  ALLOW_PASSWORD_CHANGE_SESSION,
  AuthenticatedRequest,
} from './access-token.guard';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 8;
const LOGIN_BUCKET_LIMIT = 10_000;

type LoginBucket = { failures: number; expiresAt: number };

// Process-local defense in depth for the legacy Firebase route only.
// Native login uses the shared database-backed HMAC limiter below.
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

type RequestWithIdentity = FastifyRequest & {
  ip: string;
  headers: FastifyRequest['headers'] & { 'user-agent'?: string };
};

function bearerToken(request: FastifyRequest): string {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new UnauthorizedException('Bearer token required');
  }
  return header.slice(7).trim();
}

function principalUserId(request: AuthenticatedRequest): string {
  const userId = request.principal?.userId;
  if (!userId) throw new UnauthorizedException('Invalid token or unavailable account');
  return userId;
}

function userAgent(request: FastifyRequest): string | undefined {
  const value = request.headers['user-agent'];
  return typeof value === 'string' ? value : undefined;
}

@Controller('auth')
export class AuthController {
  private readonly loginAttempts = new LoginAttemptLimiter();

  constructor(
    @Inject(FirebaseAuthenticationService)
    private readonly firebase: FirebaseAuthenticationService,
    @Inject(NativeAuthenticationService)
    private readonly native: NativeAuthenticationService,
    @Inject(NativeLoginThrottleService)
    private readonly nativeThrottle: NativeLoginThrottleService,
    @Inject(PasswordRecoveryService)
    private readonly recovery: PasswordRecoveryService,
    @Inject(MfaService)
    private readonly mfa: MfaService,
  ) {}

  private readonly recoveryAttempts = new LoginAttemptLimiter();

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

  @Post('native/login')
  async nativeLogin(
    @Body() body: unknown,
    @Req() request: RequestWithIdentity,
  ) {
    if (!body || typeof body !== 'object') {
      throw new UnauthorizedException('Invalid email or password');
    }
    const input = body as Record<string, unknown>;
    const email = typeof input.email === 'string' ? input.email : '';
    const ip = request.ip || 'unknown';

    await this.nativeThrottle.assertAllowed(email, ip);
    try {
      const result = await this.native.login(email, input.password, userAgent(request));
      // A correct password with a pending second factor is not a full success:
      // keep the failure counters so the code cannot be brute-forced by looping logins.
      if (!('mfaRequired' in result)) await this.nativeThrottle.clear(email);
      return { data: result };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        await this.nativeThrottle.recordFailure(email, ip);
      }
      throw error;
    }
  }

  @Post('native/login/mfa')
  @HttpCode(HttpStatus.OK)
  async nativeLoginMfa(
    @Body() body: unknown,
    @Req() request: RequestWithIdentity,
  ) {
    const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
    const ip = request.ip || 'unknown';
    const { userId, email } = await this.mfa.peekChallenge(input.challengeToken);
    const key = `mfa:${userId}`;
    await this.nativeThrottle.assertAllowed(key, ip);
    try {
      const result = await this.native.completeMfaLogin(input.challengeToken, input.code, userAgent(request));
      await this.nativeThrottle.clear(key);
      if (email) await this.nativeThrottle.clear(email);
      return { data: result };
    } catch (error) {
      if (error instanceof UnauthorizedException) await this.nativeThrottle.recordFailure(key, ip);
      throw error;
    }
  }

  @Get('native/mfa')
  @UseGuards(AccessTokenGuard)
  async mfaStatus(@Req() request: AuthenticatedRequest) {
    return { data: await this.mfa.status(principalUserId(request)) };
  }

  @Post('native/mfa/setup')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  async mfaSetup(@Req() request: AuthenticatedRequest) {
    return { data: await this.mfa.beginSetup(principalUserId(request)) };
  }

  @Post('native/mfa/enable')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  async mfaEnable(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
    const userId = principalUserId(request);
    await this.nativeThrottle.assertAllowed(`mfa:${userId}`, request.ip || 'unknown');
    try {
      return { data: await this.mfa.confirmSetup(userId, input.code) };
    } catch (error) {
      if (error instanceof UnauthorizedException) await this.nativeThrottle.recordFailure(`mfa:${userId}`, request.ip || 'unknown');
      throw error;
    }
  }

  @Post('native/mfa/disable')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  async mfaDisable(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
    const userId = principalUserId(request);
    await this.nativeThrottle.assertAllowed(`mfa:${userId}`, request.ip || 'unknown');
    try {
      await this.mfa.disable(userId, input.password, input.code);
    } catch (error) {
      if (error instanceof UnauthorizedException) await this.nativeThrottle.recordFailure(`mfa:${userId}`, request.ip || 'unknown');
      throw error;
    }
    return { data: { disabled: true } };
  }

  // Always answers identically so account existence is never revealed. Delivery
  // happens in the background; the per-address cap lives in the service.
  @Post('native/forgot-password')
  @HttpCode(HttpStatus.OK)
  async nativeForgotPassword(
    @Body() body: unknown,
    @Req() request: RequestWithIdentity,
  ) {
    const ip = request.ip || 'unknown';
    this.recoveryAttempts.assertAllowed(ip);
    this.recoveryAttempts.recordFailure(ip);
    const email = body && typeof body === 'object'
      ? (body as Record<string, unknown>).email
      : undefined;
    void this.recovery.request(email, request.ip);
    return { data: { requested: true } };
  }

  @Post('native/reset-password')
  @HttpCode(HttpStatus.OK)
  async nativeResetPassword(
    @Body() body: unknown,
    @Req() request: RequestWithIdentity,
  ) {
    const ip = request.ip || 'unknown';
    this.recoveryAttempts.assertAllowed(`reset:${ip}`);
    const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
    try {
      await this.recovery.reset(input.token, input.newPassword, request.ip);
    } catch (error) {
      if (error instanceof UnauthorizedException) this.recoveryAttempts.recordFailure(`reset:${ip}`);
      throw error;
    }
    return { data: { reset: true } };
  }

  @Post('native/change-password')
  @SetMetadata(ALLOW_PASSWORD_CHANGE_SESSION, true)
  @UseGuards(AccessTokenGuard)
  async nativeChangePassword(
    @Body() body: unknown,
    @Req() request: FastifyRequest,
  ) {
    const input = body && typeof body === 'object'
      ? body as Record<string, unknown>
      : {};
    return {
      data: await this.native.changePassword(
        bearerToken(request),
        input.newPassword,
        userAgent(request),
      ),
    };
  }

  @Post('native/logout')
  @SetMetadata(ALLOW_PASSWORD_CHANGE_SESSION, true)
  @UseGuards(AccessTokenGuard)
  async nativeLogout(@Req() request: FastifyRequest) {
    return { data: await this.native.logout(bearerToken(request)) };
  }

  @Post('native/rotate')
  @UseGuards(AccessTokenGuard)
  async nativeRotate(@Req() request: FastifyRequest) {
    return {
      data: await this.native.rotate(bearerToken(request), userAgent(request)),
    };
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
