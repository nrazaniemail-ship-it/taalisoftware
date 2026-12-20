import { describe, expect, it } from 'vitest';
import { parseCreateOrganization, parseCreateProject } from './center-projects-input';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
describe('center projects input', () => {
  it('requires one lead and three different assessors', () => {
    const ok = parseCreateProject({ organizationId: id(1), title: ' پروژه ', leadAssessorId: id(2), assessorIds: [id(3), id(4), id(5)] });
    expect(ok.title).toBe('پروژه');
    expect(ok.modelVersionId).toBeNull();
    expect(() => parseCreateProject({ organizationId: id(1), title: 't', leadAssessorId: id(2), assessorIds: [id(3), id(4)] })).toThrow();
    expect(() => parseCreateProject({ organizationId: id(1), title: 't', leadAssessorId: id(2), assessorIds: [id(3), id(4), id(2)] })).toThrow();
    expect(() => parseCreateProject({ organizationId: 'x', title: 't', leadAssessorId: id(2), assessorIds: [id(3), id(4), id(5)] })).toThrow();
  });
  it('validates organization codes', () => {
    expect(parseCreateOrganization({ code: 'ORG-1', displayName: 'الف' }).legalName).toBe('الف');
    expect(() => parseCreateOrganization({ code: 'bad code', displayName: 'الف' })).toThrow();
  });

  it('parses organization industry and size', () => {
    const ok = parseCreateOrganization({ code: 'ORG-1', displayName: 'الف', industry: ' فناوری ', sizeCategory: 'medium' });
    expect(ok.industry).toBe('فناوری');
    expect(ok.sizeCategory).toBe('medium');
    const empty = parseCreateOrganization({ code: 'ORG-2', displayName: 'ب' });
    expect(empty.industry).toBeNull();
    expect(empty.sizeCategory).toBeNull();
    expect(() => parseCreateOrganization({ code: 'ORG-3', displayName: 'ج', sizeCategory: 'huge' })).toThrow();
  });
});
