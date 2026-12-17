import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IdentityAccountService } from './identity-account.service';

interface FirebaseSignInResponse {
  idToken: string;
  refreshToken: string;
  expiresIn: string;
  localId: string;
}
interface FirebaseRefreshResponse {
  id_token: string;
  refresh_token: string;
  expires_in: string;
  user_id: string;
}

@Injectable()
export class FirebaseAuthenticationService {
  constructor(
    private readonly config: ConfigService,
    private readonly accounts: IdentityAccountService,
  ) {}

  private get apiKey(): string {
    const key = this.config.get<string>('FIREBASE_WEB_API_KEY');
    if (!key) throw new ServiceUnavailableException('Authentication is not configured');
    return key;
  }

  async signInWithUsername(username: string, password: string) {
    const email = await this.accounts.findLoginEmail(username);
    if (!email) throw new UnauthorizedException('Invalid username or password');

    let response: Response;
    try {
      response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(this.apiKey)}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email, password, returnSecureToken: true }),
          signal: AbortSignal.timeout(10_000),
        },
      );
    } catch {
      throw new ServiceUnavailableException('Authentication provider is unavailable');
    }
    if (!response.ok) throw new UnauthorizedException('Invalid username or password');
    const result = await response.json() as FirebaseSignInResponse;
    if (!result.idToken || !result.refreshToken || !result.localId || !result.expiresIn) {
      throw new UnauthorizedException('Invalid username or password');
    }
    return {
      idToken: result.idToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
      uid: result.localId,
    };
  }

  async refresh(refreshToken: string) {
    let response: Response;
    try {
      response = await fetch(
        `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(this.apiKey)}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
          signal: AbortSignal.timeout(10_000),
        },
      );
    } catch {
      throw new ServiceUnavailableException('Authentication provider is unavailable');
    }
    if (!response.ok) throw new UnauthorizedException('Session expired');
    const result = await response.json() as FirebaseRefreshResponse;
    if (!result.id_token || !result.refresh_token || !result.user_id || !result.expires_in) {
      throw new UnauthorizedException('Session expired');
    }
    return {
      idToken: result.id_token,
      refreshToken: result.refresh_token,
      expiresIn: result.expires_in,
      uid: result.user_id,
    };
  }
}
