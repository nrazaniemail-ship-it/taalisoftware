import { BadRequestException } from '@nestjs/common';
import { text } from '../directory/directory-input';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuid(value: unknown, field: string): string {
  if (typeof value !== 'string' || !UUID.test(value)) throw new BadRequestException(`${field} نامعتبر است.`);
  return value.toLowerCase();
}

export const ORGANIZATION_SIZES = ['small', 'medium', 'large'] as const;
export type OrganizationSize = typeof ORGANIZATION_SIZES[number];

export interface CreateOrganizationInput {
  code: string; legalName: string; displayName: string;
  industry: string | null; sizeCategory: OrganizationSize | null;
}

export function parseCreateOrganization(body: unknown): CreateOrganizationInput {
  const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  const code = text(input.code, 'کد سازمان', 64, true) as string;
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(code)) {
    throw new BadRequestException('کد سازمان فقط شامل حروف لاتین، عدد، خط تیره و زیرخط باشد.');
  }
  const displayName = text(input.displayName, 'نام سازمان', 200, true) as string;
  const sizeRaw = typeof input.sizeCategory === 'string' ? input.sizeCategory.trim() : '';
  if (sizeRaw && !(ORGANIZATION_SIZES as readonly string[]).includes(sizeRaw)) {
    throw new BadRequestException('اندازه سازمان باید کوچک، متوسط یا بزرگ باشد.');
  }
  return {
    code, displayName,
    legalName: text(input.legalName, 'نام حقوقی', 300, false) ?? displayName,
    industry: text(input.industry, 'صنعت', 120, false) ?? null,
    sizeCategory: (sizeRaw || null) as OrganizationSize | null,
  };
}

export interface CreateProjectInput {
  organizationId: string;
  title: string;
  modelVersionId: string | null;
  leadAssessorId: string;
  assessorIds: string[];
}

export function parseCreateProject(body: unknown): CreateProjectInput {
  const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  const leadAssessorId = uuid(input.leadAssessorId, 'سرارزیاب');
  if (!Array.isArray(input.assessorIds) || input.assessorIds.length !== 3) {
    throw new BadRequestException('دقیقاً سه ارزیاب باید انتخاب شود.');
  }
  const assessorIds = input.assessorIds.map((id) => uuid(id, 'ارزیاب'));
  if (new Set([leadAssessorId, ...assessorIds]).size !== 4) {
    throw new BadRequestException('سرارزیاب و سه ارزیاب باید چهار فرد متفاوت باشند.');
  }
  return {
    organizationId: uuid(input.organizationId, 'سازمان'),
    title: text(input.title, 'عنوان پروژه', 240, true) as string,
    modelVersionId: input.modelVersionId ? uuid(input.modelVersionId, 'مدل تعالی') : null,
    leadAssessorId,
    assessorIds,
  };
}

export function parseUpdateProject(body: unknown): { title: string } {
  const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  return { title: text(input.title, 'عنوان پروژه', 240, true) as string };
}
