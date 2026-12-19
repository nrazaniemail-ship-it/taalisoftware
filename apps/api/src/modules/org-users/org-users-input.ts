import { BadRequestException } from '@nestjs/common';
import { normalizeEmail, text } from '../directory/directory-input';

/** Roles the organization-portal manager may give to users of its own organization. */
export const ORG_USER_ROLES = ['organization_excellence_officer', 'statement_editor', 'viewer'] as const;
export type OrgUserRole = (typeof ORG_USER_ROLES)[number];

function role(value: unknown): OrgUserRole {
  if (typeof value !== 'string' || !(ORG_USER_ROLES as readonly string[]).includes(value)) {
    throw new BadRequestException('نقش کاربر در درگاه سازمان نامعتبر است.');
  }
  return value as OrgUserRole;
}

export interface CreateOrgUserInput {
  fullName: string;
  email: string;
  phone: string | null;
  roleCode: OrgUserRole;
}

export function parseCreateOrgUser(body: unknown): CreateOrgUserInput {
  const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  return {
    fullName: text(input.fullName, 'نام و نام خانوادگی', 200, true) as string,
    email: normalizeEmail(input.email),
    phone: text(input.phone, 'تلفن', 40, false),
    roleCode: role(input.roleCode),
  };
}

export interface UpdateOrgUserInput {
  fullName?: string;
  email?: string;
  phone?: string | null;
  roleCode?: OrgUserRole;
  isActive?: boolean;
}

export function parseUpdateOrgUser(body: unknown): UpdateOrgUserInput {
  const input = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  const out: UpdateOrgUserInput = {};
  if (input.fullName !== undefined) out.fullName = text(input.fullName, 'نام و نام خانوادگی', 200, true) as string;
  if (input.email !== undefined) out.email = normalizeEmail(input.email);
  if (input.phone !== undefined) out.phone = text(input.phone, 'تلفن', 40, false);
  if (input.roleCode !== undefined) out.roleCode = role(input.roleCode);
  if (input.isActive !== undefined) {
    if (typeof input.isActive !== 'boolean') throw new BadRequestException('وضعیت فعال بودن نامعتبر است.');
    out.isActive = input.isActive;
  }
  if (Object.keys(out).length === 0) throw new BadRequestException('هیچ تغییری ارسال نشده است.');
  return out;
}
