import { describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { OrganizationsController } from './organizations.controller';

function createDatabase(rows: unknown[]) {
  const query = {
    innerJoin: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
  };
  query.innerJoin.mockReturnValue(query);
  query.where.mockReturnValue(query);
  query.orderBy.mockResolvedValue(rows);
  query.limit.mockResolvedValue(rows);
  const db = { execute: vi.fn().mockResolvedValue({ rows: [] }), selectDistinct: vi.fn().mockReturnValue({ from: vi.fn().mockReturnValue(query) }) };
  return { db, query };
}

describe('OrganizationsController', () => {
  it('returns only the organizations selected by the membership and permission query', async () => {
    const rows = [{
      id: '8b5f6e8d-4c62-4e31-8b10-8f83ccf6d321',
      code: 'ORG-001',
      legalName: 'Legal name',
      displayName: 'Organization',
      status: 'active',
    }];
    const { db, query } = createDatabase(rows);
    const controller = new OrganizationsController(db as never);

    await expect(controller.list({ principal: { userId: '8b5f6e8d-4c62-4e31-8b10-8f83ccf6d000' } } as never))
      .resolves.toEqual({ data: rows });
    expect(db.execute).toHaveBeenCalledOnce(); // primary-owner check (not an owner here)
    expect(db.selectDistinct).toHaveBeenCalledOnce();
    expect(query.innerJoin).toHaveBeenCalledTimes(5);
    expect(query.where).toHaveBeenCalledOnce();
    expect(query.orderBy).toHaveBeenCalledOnce();
  });

  it('lets the primary owner see every active organization without the membership query', async () => {
    const all = [{ id: 'o1' }, { id: 'o2' }];
    const { db } = createDatabase([]);
    db.execute.mockResolvedValueOnce({ rows: [{ '?column?': 1 }] }).mockResolvedValueOnce({ rows: all });
    const controller = new OrganizationsController(db as never);
    await expect(controller.list({ principal: { userId: 'owner-id' } } as never)).resolves.toEqual({ data: all });
    expect(db.selectDistinct).not.toHaveBeenCalled();
  });

  it('rejects a request without a verified principal', async () => {
    const { db } = createDatabase([]);
    const controller = new OrganizationsController(db as never);
    await expect(controller.list({} as never)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.selectDistinct).not.toHaveBeenCalled();
  });
});
