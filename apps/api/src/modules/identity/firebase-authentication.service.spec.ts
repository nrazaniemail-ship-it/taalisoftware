import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FirebaseAuthenticationService } from './firebase-authentication.service';

const accounts = { findLoginEmail: vi.fn() };
const config = { get: vi.fn(() => 'test-web-api-key') };

describe('FirebaseAuthenticationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    accounts.findLoginEmail.mockResolvedValue('person@example.test');
  });

  it('resolves username internally and returns Firebase tokens without exposing the email', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      idToken: 'firebase-id-token',
      refreshToken: 'firebase-refresh-token',
      expiresIn: '3600',
      localId: 'firebase-uid',
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const service = new FirebaseAuthenticationService(config as never, accounts as never);
    const result = await service.signInWithUsername('NZ-284731', 'password');
    expect(accounts.findLoginEmail).toHaveBeenCalledWith('NZ-284731');
    expect(JSON.stringify(result)).not.toContain('person@example.test');
    expect(result.idToken).toBe('firebase-id-token');
    const request = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(request.email).toBe('person@example.test');
    expect(request.password).toBe('password');
  });

  it('does not call Firebase when the internal username is unknown', async () => {
    accounts.findLoginEmail.mockResolvedValue(null);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const service = new FirebaseAuthenticationService(config as never, accounts as never);
    await expect(service.signInWithUsername('unknown-user', 'password')).rejects.toThrow('Invalid username or password');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('exchanges a refresh token for a new Firebase ID token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id_token: 'new-id-token', refresh_token: 'new-refresh-token', expires_in: '3600', user_id: 'firebase-uid',
    }), { status: 200, headers: { 'content-type': 'application/json' } })));
    const service = new FirebaseAuthenticationService(config as never, accounts as never);
    const result = await service.refresh('old-refresh-token-123456789');
    expect(result.idToken).toBe('new-id-token');
    expect(result.refreshToken).toBe('new-refresh-token');
  });
});
