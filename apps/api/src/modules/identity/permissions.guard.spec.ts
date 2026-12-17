import { describe, expect, it } from 'vitest';
import { mergePermissionGrants, missingPermissions } from './permissions.guard';

describe('permission grant evaluation', () => {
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

  it('combines organization and center-scoped grants without duplicates', () => {
    expect(mergePermissionGrants(['organization.read'], ['organization.read', 'directory.manage']))
      .toEqual(['organization.read', 'directory.manage']);
  });

  it('allows a center-scoped owner grant to be evaluated without tenant grants', () => {
    expect(missingPermissions(
      ['center.portal.access', 'directory.manage'],
      mergePermissionGrants([], ['center.portal.access', 'directory.manage']),
    )).toEqual([]);
  });
});
