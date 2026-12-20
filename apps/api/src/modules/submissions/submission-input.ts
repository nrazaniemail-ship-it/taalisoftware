import { createHash } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { text } from '../directory/directory-input';

export const SUBMISSION_KINDS = ['statement', 'assessment'] as const;
export type SubmissionKind = (typeof SUBMISSION_KINDS)[number];
/** Fastify's default body limit is 1 MiB; keep the stored document below it. */
export const MAX_PAYLOAD_BYTES = 900 * 1024;

export interface CreateSubmissionInput {
  projectId: string;
  kind: SubmissionKind;
  title: string;
  payload: unknown;
  payloadJson: string;
  sha256: string;
  bytes: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseCreateSubmission(body: unknown): CreateSubmissionInput {
  const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  if (typeof input.projectId !== 'string' || !UUID.test(input.projectId)) {
    throw new BadRequestException('پروژه مقصد انتخاب نشده است.');
  }
  if (typeof input.kind !== 'string' || !(SUBMISSION_KINDS as readonly string[]).includes(input.kind)) {
    throw new BadRequestException('نوع سند باید اظهارنامه یا ارزیابی باشد.');
  }
  const title = text(input.title, 'عنوان سند', 240, true) as string;
  const payload = input.payload;
  if (payload === null || typeof payload !== 'object') {
    throw new BadRequestException('محتوای سند نامعتبر است.');
  }
  const payloadJson = JSON.stringify(payload);
  const bytes = Buffer.byteLength(payloadJson, 'utf8');
  if (bytes > MAX_PAYLOAD_BYTES) throw new BadRequestException('حجم سند بیش از حد مجاز است.');
  return {
    projectId: input.projectId.toLowerCase(),
    kind: input.kind as SubmissionKind,
    title,
    payload,
    payloadJson,
    sha256: createHash('sha256').update(payloadJson).digest('hex'),
    bytes,
  };
}

export function parseReview(body: unknown): { decision: 'accept' | 'return'; note: string | null } {
  const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  if (input.decision !== 'accept' && input.decision !== 'return') {
    throw new BadRequestException('تصمیم بررسی نامعتبر است.');
  }
  const note = text(input.note, 'توضیح', 1000, input.decision === 'return');
  return { decision: input.decision, note };
}
