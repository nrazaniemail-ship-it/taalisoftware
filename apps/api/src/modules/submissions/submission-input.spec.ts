import { describe, expect, it } from 'vitest';
import { parseCreateSubmission, parseReview } from './submission-input';

const pid = '11111111-1111-4111-8111-111111111111';
describe('submission input', () => {
  it('hashes the exact stored payload', () => {
    const r = parseCreateSubmission({ projectId: pid, kind: 'statement', title: 'اظهارنامه', payload: { a: 1 } });
    expect(r.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(r.bytes).toBe(7);
  });
  it('rejects bad project, kind, empty and oversized payloads', () => {
    expect(() => parseCreateSubmission({ projectId: 'x', kind: 'statement', title: 't', payload: {} })).toThrow();
    expect(() => parseCreateSubmission({ projectId: pid, kind: 'other', title: 't', payload: {} })).toThrow();
    expect(() => parseCreateSubmission({ projectId: pid, kind: 'assessment', title: 't', payload: 'str' })).toThrow();
    expect(() => parseCreateSubmission({ projectId: pid, kind: 'assessment', title: 't', payload: { big: 'x'.repeat(950000) } })).toThrow();
  });
  it('requires a note when returning a document', () => {
    expect(() => parseReview({ decision: 'return' })).toThrow();
    expect(parseReview({ decision: 'accept' })).toEqual({ decision: 'accept', note: null });
  });
});
