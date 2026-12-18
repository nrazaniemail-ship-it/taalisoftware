import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { DATABASE } from '../../infrastructure/database/database.module';
import { users } from '@taali/database';
import { AuthenticatedPrincipal } from './oidc-token.service';

@Injectable()
export class IdentityAccountService {
  constructor(@Inject(DATABASE) private readonly db: NodePgDatabase) {}

  async findLoginEmail(username: string): Promise<string | null> {
    const [account] = await this.db.select({
      email: users.email,
      status: users.status,
    }).from(users).where(sql`lower(${users.username}) = ${username.toLowerCase()}`).limit(1);
    if (!account || account.status !== 'active' || !account.email) return null;
    return account.email;
  }

  async resolveByUserId(userId: string): Promise<{
    userId: string;
    username: string | null;
    fullName: string;
  }> {
    const [account] = await this.db.select({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
      status: users.status,
    }).from(users).where(eq(users.id, userId)).limit(1);

    if (!account || account.status !== 'active') {
      throw new ForbiddenException(
        'No active internal account exists for this user',
      );
    }

    return {
      userId: account.id,
      username: account.username,
      fullName: account.fullName,
    };
  }

  async resolve(principal: AuthenticatedPrincipal): Promise<{
    userId: string;
    username: string | null;
    fullName: string;
  }> {
    const [mapped] = await this.db.select({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
      status: users.status,
    }).from(users).where(eq(users.externalSubject, principal.subject)).limit(1);

    if (mapped) {
      if (mapped.status !== 'active') throw new ForbiddenException('Account is not active');
      return { userId: mapped.id, username: mapped.username, fullName: mapped.fullName };
    }

    if (!principal.email || !principal.emailVerified) {
      throw new ForbiddenException('No active internal account is linked to this identity');
    }

    const candidates = await this.db.select({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
    }).from(users).where(and(
      eq(users.status, 'active'),
      isNull(users.externalSubject),
      sql`lower(${users.email}) = ${principal.email.toLowerCase()}`,
    )).limit(2);

    if (candidates.length !== 1) {
      throw new ForbiddenException('No unique active internal account matches this verified identity');
    }

    const candidate = candidates[0];
    if (!candidate) {
      throw new ForbiddenException('No unique active internal account matches this verified identity');
    }

    const [linked] = await this.db.update(users)
      .set({ externalSubject: principal.subject })
      .where(and(
        eq(users.id, candidate.id),
        eq(users.status, 'active'),
        isNull(users.externalSubject),
      ))
      .returning({
        id: users.id,
        username: users.username,
        fullName: users.fullName,
      });

    if (linked) {
      return { userId: linked.id, username: linked.username, fullName: linked.fullName };
    }

    const [raceWinner] = await this.db.select({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
      status: users.status,
    }).from(users).where(eq(users.externalSubject, principal.subject)).limit(1);

    if (!raceWinner || raceWinner.status !== 'active') {
      throw new ForbiddenException('Unable to link identity to an active internal account');
    }
    return { userId: raceWinner.id, username: raceWinner.username, fullName: raceWinner.fullName };
  }
}
