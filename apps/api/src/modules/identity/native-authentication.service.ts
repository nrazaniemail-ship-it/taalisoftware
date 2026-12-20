import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, eq, sql } from 'drizzle-orm';

import {
  userAuthCredentials,
  users,
} from '@taali/database';
import { DATABASE } from '../../infrastructure/database/database.module';
import { NativeSessionResult, NativeSessionService } from './native-session.service';
import { PasswordHasherService } from './password-hasher.service';
import { assertPasswordPolicy } from './password-policy';
import { MfaService } from './mfa.service';

const MAX_EMAIL_LENGTH = 320;
const MAX_PASSWORD_BYTES = 1_024;

// A syntactically valid, deliberately non-user hash keeps unknown-account
// login attempts on the same Argon2 verification path as known accounts.
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQxMjM0NTY3OA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export interface NativeAuthenticationResult {
  token: string;
  tokenType: 'Bearer';
  sessionType: 'standard' | 'password_change';
  mustChangePassword: boolean;
  expiresAt: Date;
}

export interface MfaChallengeResult {
  mfaRequired: true;
  challengeToken: string;
  expiresAt: Date;
}

function toAuthenticationResult(
  session: NativeSessionResult,
): NativeAuthenticationResult {
  return {
    token: session.token,
    tokenType: 'Bearer',
    sessionType: session.sessionType,
    mustChangePassword: session.sessionType === 'password_change',
    expiresAt: session.expiresAt,
  };
}

@Injectable()
export class NativeAuthenticationService {
  constructor(
    @Inject(DATABASE)
    private readonly db: NodePgDatabase,
    @Inject(NativeSessionService) private readonly sessions: NativeSessionService,
    @Inject(PasswordHasherService) private readonly passwords: PasswordHasherService,
    @Inject(MfaService) private readonly mfa: MfaService,
  ) {}

  async login(
    email: unknown,
    password: unknown,
    userAgent?: string,
  ): Promise<NativeAuthenticationResult | MfaChallengeResult> {
    const normalizedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (
      normalizedEmail.length === 0 ||
      normalizedEmail.length > MAX_EMAIL_LENGTH ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      typeof password !== 'string' ||
      password.length === 0 ||
      Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const [credential] = await this.db
      .select({
        userId: users.id,
        passwordHash: userAuthCredentials.passwordHash,
        mustChangePassword: userAuthCredentials.mustChangePassword,
        temporaryPasswordValid: sql<boolean>`(
          ${userAuthCredentials.temporaryPasswordExpiresAt} > now()
        )`,
      })
      .from(users)
      .innerJoin(
        userAuthCredentials,
        eq(userAuthCredentials.userId, users.id),
      )
      .where(and(
        eq(users.status, 'active'),
        sql`lower(${users.email}) = ${normalizedEmail}`,
      ))
      .limit(1);

    const passwordMatches = await this.passwords.verifyPassword(
      password,
      credential?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );

    if (
      !credential ||
      !passwordMatches ||
      (credential.mustChangePassword && !credential.temporaryPasswordValid)
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Second factor: the password alone never yields a session once 2FA is on.
    if (await this.mfa.isEnabled(credential.userId)) {
      const challenge = await this.mfa.createChallenge(credential.userId);
      return { mfaRequired: true, challengeToken: challenge.token, expiresAt: challenge.expiresAt };
    }

    const session = await this.sessions.createSession(
      credential.userId,
      credential.mustChangePassword ? 'password_change' : 'standard',
      userAgent,
    );

    return toAuthenticationResult(session);
  }

  /** Completes a login that required a second factor. */
  async completeMfaLogin(
    challengeToken: unknown,
    code: unknown,
    userAgent?: string,
  ): Promise<NativeAuthenticationResult> {
    const userId = await this.mfa.completeChallenge(challengeToken, code);
    const [credential] = await this.db
      .select({
        mustChangePassword: userAuthCredentials.mustChangePassword,
        temporaryPasswordValid: sql<boolean>`(
          ${userAuthCredentials.temporaryPasswordExpiresAt} > now()
        )`,
        status: users.status,
      })
      .from(users)
      .innerJoin(userAuthCredentials, eq(userAuthCredentials.userId, users.id))
      .where(eq(users.id, userId))
      .limit(1);
    if (
      !credential ||
      credential.status !== 'active' ||
      (credential.mustChangePassword && !credential.temporaryPasswordValid)
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const session = await this.sessions.createSession(
      userId,
      credential.mustChangePassword ? 'password_change' : 'standard',
      userAgent,
    );
    return toAuthenticationResult(session);
  }

  async changePassword(
    sessionToken: string,
    newPassword: unknown,
    userAgent?: string,
  ): Promise<NativeAuthenticationResult> {
    if (
      typeof sessionToken !== 'string' ||
      sessionToken.length === 0 ||
      typeof newPassword !== 'string'
    ) {
      throw new UnauthorizedException('Invalid password-change session');
    }

    const currentSession = await this.sessions.validateSession(sessionToken);
    if (currentSession.sessionType !== 'password_change') {
      throw new UnauthorizedException('Invalid password-change session');
    }

    const [credential] = await this.db
      .select({
        passwordHash: userAuthCredentials.passwordHash,
        mustChangePassword: userAuthCredentials.mustChangePassword,
        temporaryPasswordValid: sql<boolean>`(
          ${userAuthCredentials.temporaryPasswordExpiresAt} > now()
        )`,
      })
      .from(userAuthCredentials)
      .where(eq(userAuthCredentials.userId, currentSession.userId))
      .limit(1);

    if (
      !credential ||
      !credential.mustChangePassword ||
      !credential.temporaryPasswordValid
    ) {
      throw new UnauthorizedException('Invalid password-change session');
    }

    assertPasswordPolicy(newPassword);

    let newPasswordHash: string;
    try {
      // Argon2id runs before completePasswordChange acquires row locks.
      newPasswordHash = await this.passwords.hashPassword(newPassword);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : 'New password does not meet the password policy';
      throw new BadRequestException(message);
    }

    const completed = await this.sessions.completePasswordChange(
      currentSession.sessionId,
      currentSession.userId,
      credential.passwordHash,
      newPasswordHash,
      userAgent,
    );

    return toAuthenticationResult(completed);
  }

  async logout(sessionToken: string): Promise<{ signedOut: true }> {
    if (typeof sessionToken === 'string') {
      await this.sessions.revokeSession(sessionToken);
    }
    return { signedOut: true };
  }

  async rotate(
    sessionToken: string,
    userAgent?: string,
  ): Promise<NativeAuthenticationResult> {
    if (typeof sessionToken !== 'string' || sessionToken.length === 0) {
      throw new UnauthorizedException('Invalid session');
    }
    const rotated = await this.sessions.rotateSession(sessionToken, userAgent);
    return toAuthenticationResult(rotated);
  }
}
