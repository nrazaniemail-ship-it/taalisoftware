import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { IdentityAccountService } from './identity-account.service';
import { users } from '@taali/database';

function createService(result: unknown[]) {
  const limit = vi.fn().mockResolvedValue(result);
  const where = vi.fn().mockReturnValue({ limit });
  const from = vi.fn().mockReturnValue({ where });
  const select = vi.fn().mockReturnValue({ from });

  return {
    service: new IdentityAccountService({ select } as never),
    mocks: { select, from, where, limit },
  };
}

describe('IdentityAccountService.resolveByUserId', () => {
  it('returns an active internal account', async () => {
    const { service, mocks } = createService([{
      id: 'user-001',
      username: 'person@example.com',
      fullName: 'Test User',
      status: 'active',
    }]);

    await expect(service.resolveByUserId('user-001')).resolves.toEqual({
      userId: 'user-001',
      username: 'person@example.com',
      fullName: 'Test User',
    });

    expect(mocks.from).toHaveBeenCalledWith(users);
    expect(mocks.limit).toHaveBeenCalledWith(1);
  });

  it('rejects an inactive account', async () => {
    const { service } = createService([{
      id: 'user-002',
      username: 'inactive@example.com',
      fullName: 'Inactive User',
      status: 'inactive',
    }]);

    await expect(
      service.resolveByUserId('user-002'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects an unknown user ID', async () => {
    const { service } = createService([]);

    await expect(
      service.resolveByUserId('unknown-user'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a suspended account', async () => {
    const { service } = createService([{
      id: 'user-003',
      username: null,
      fullName: 'Suspended User',
      status: 'suspended',
    }]);

    await expect(
      service.resolveByUserId('user-003'),
    ).rejects.toThrow(
      'No active internal account exists for this user',
    );
  });
});
