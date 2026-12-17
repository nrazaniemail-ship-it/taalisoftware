import { Body, Controller, Post, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { FirebaseAuthenticationService } from './firebase-authentication.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly firebase: FirebaseAuthenticationService) {}

  @Post('login')
  async login(@Body() body: unknown) {
    if (!body || typeof body !== 'object') throw new UnauthorizedException('Invalid username or password');
    const input = body as Record<string, unknown>;
    const username = typeof input.username === 'string' ? input.username.trim() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username) || password.length < 1 || password.length > 256) {
      throw new UnauthorizedException('Invalid username or password');
    }
    return { data: await this.firebase.signInWithUsername(username, password) };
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
