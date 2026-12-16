import { describe, expect, it } from 'vitest';
import { missingPermissions } from './permissions.guard';

describe('missingPermissions', () => {
  it('returns only permissions not granted to the active membership', () => {
    expect(missingPermissions(
      ['organization.read', 'assessment.read', 'assessment.score'],
      ['organization.read', 'assessment.read'],
    )).toEqual(['assessment.score']);
  });

  it('returns no missing permissions when all requirements are granted', () => {
    expect(missingPermissions(['organization.read'], ['organization.read', 'project.read'])).toEqual([]);
  });

  it('does not treat an empty grant set as authorization', () => {
    expect(missingPermissions(['organization.read'], [])).toEqual(['organization.read']);
  });
});
