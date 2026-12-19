import { BadRequestException } from '@nestjs/common';

export const DIRECTORY_TYPES = ['assessor', 'center_staff', 'organization_contact'] as const;
export type DirectoryType = (typeof DIRECTORY_TYPES)[number];
export const QUALIFICATION_STATUSES = ['pending', 'qualified', 'suspended', 'expired'] as const;
export type QualificationStatus = (typeof QUALIFICATION_STATUSES)[number];
/** Center-level roles that the directory UI may grant; owner/admin grants are deliberately excluded. */
export const GRANTABLE_CENTER_ROLES = ['nejat_expert', 'lead_assessor', 'assessor'] as const;

const EMAIL = /^[^\s@<>"',;:()[\]\\]+@[^\s@<>"',;:()[\]\\]+\.[^\s@<>"',;:()[\]\\]+$/;

export function normalizeEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!email || email.length > 320 || !EMAIL.test(email)) {
    throw new BadRequestException('ایمیل معتبر نیست.');
  }
  return email;
}

export function text(value: unknown, field: string, max: number, required: boolean): string | null {
  if (value === undefined || value === null || value === '') {
    if (required) throw new BadRequestException(`${field} الزامی است.`);
    return null;
  }
  if (typeof value !== 'string') throw new BadRequestException(`${field} نامعتبر است.`);
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (required && !trimmed) throw new BadRequestException(`${field} الزامی است.`);
  if (trimmed.length > max) throw new BadRequestException(`${field} بیش از حد طولانی است.`);
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) throw new BadRequestException(`${field} نامعتبر است.`);
  return trimmed || null;
}

function specialties(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 30) {
    throw new BadRequestException('حوزه‌های تخصصی نامعتبر است.');
  }
  const items = value.map((item) => text(item, 'حوزه تخصصی', 80, true) as string);
  return [...new Set(items)];
}

function years(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 80) throw new BadRequestException('سابقه کار نامعتبر است.');
  return n;
}

function directoryType(value: unknown): DirectoryType {
  if (typeof value === 'string' && (DIRECTORY_TYPES as readonly string[]).includes(value)) {
    return value as DirectoryType;
  }
  throw new BadRequestException('نوع فرد در دایرکتوری نامعتبر است.');
}

export interface CreateDirectoryInput {
  fullName: string;
  email: string;
  phone: string | null;
  directoryType: DirectoryType;
  specialties: string[];
  experienceYears: number | null;
}

export function parseCreateDirectoryInput(body: unknown): CreateDirectoryInput {
  const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  return {
    fullName: text(input.fullName, 'نام و نام خانوادگی', 200, true) as string,
    email: normalizeEmail(input.email),
    phone: text(input.phone, 'تلفن', 40, false),
    directoryType: directoryType(input.directoryType),
    specialties: specialties(input.specialties),
    experienceYears: years(input.experienceYears),
  };
}

export interface UpdateDirectoryInput {
  fullName?: string;
  email?: string;
  phone?: string | null;
  directoryType?: DirectoryType;
  specialties?: string[];
  experienceYears?: number | null;
  qualificationStatus?: QualificationStatus;
  isActive?: boolean;
}

export function parseUpdateDirectoryInput(body: unknown): UpdateDirectoryInput {
  const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  const out: UpdateDirectoryInput = {};
  if (input.fullName !== undefined) out.fullName = text(input.fullName, 'نام و نام خانوادگی', 200, true) as string;
  if (input.email !== undefined) out.email = normalizeEmail(input.email);
  if (input.phone !== undefined) out.phone = text(input.phone, 'تلفن', 40, false);
  if (input.directoryType !== undefined) out.directoryType = directoryType(input.directoryType);
  if (input.specialties !== undefined) out.specialties = specialties(input.specialties);
  if (input.experienceYears !== undefined) out.experienceYears = years(input.experienceYears);
  if (input.qualificationStatus !== undefined) {
    if (typeof input.qualificationStatus !== 'string'
      || !(QUALIFICATION_STATUSES as readonly string[]).includes(input.qualificationStatus)) {
      throw new BadRequestException('وضعیت صلاحیت نامعتبر است.');
    }
    out.qualificationStatus = input.qualificationStatus as QualificationStatus;
  }
  if (input.isActive !== undefined) {
    if (typeof input.isActive !== 'boolean') throw new BadRequestException('وضعیت فعال بودن نامعتبر است.');
    out.isActive = input.isActive;
  }
  if (Object.keys(out).length === 0) throw new BadRequestException('هیچ تغییری ارسال نشده است.');
  return out;
}

export function parseRoleChange(body: unknown): { roleCode: string; action: 'grant' | 'revoke' } {
  const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  const roleCode = typeof input.roleCode === 'string' ? input.roleCode : '';
  if (!(GRANTABLE_CENTER_ROLES as readonly string[]).includes(roleCode)) {
    throw new BadRequestException('نقش مجاز نیست.');
  }
  if (input.action !== 'grant' && input.action !== 'revoke') {
    throw new BadRequestException('عملیات نقش نامعتبر است.');
  }
  return { roleCode, action: input.action };
}
