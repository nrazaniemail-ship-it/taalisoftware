import { sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import {
  pgSchema, uuid, varchar, text, boolean, primaryKey, integer, timestamp,
  index, uniqueIndex, smallint,
} from 'drizzle-orm/pg-core';

const taali = pgSchema('taali');

export const organizations = taali.table('organizations', {
  id: uuid('id').primaryKey(),
  code: varchar('code', { length: 64 }).notNull(),
  legalName: varchar('legal_name', { length: 300 }).notNull(),
  displayName: varchar('display_name', { length: 200 }).notNull(),
  status: varchar('status', { length: 20 }).notNull(),
});

export const users = taali.table('users', {
  id: uuid('id').primaryKey(),
  externalSubject: varchar('external_subject', { length: 255 }),
  username: varchar('username', { length: 320 }),
  email: varchar('email', { length: 320 }),
  fullName: varchar('full_name', { length: 200 }).notNull(),
  status: varchar('status', { length: 20 }).notNull(),
}, (table) => ({
  usernameUnique: uniqueIndex('users_username_lower_uq')
    .on(sql`lower(${table.username})`)
    .where(sql`${table.username} IS NOT NULL`),
}));

export const platformOwner = taali.table('platform_owner', {
  singleton: smallint('singleton').primaryKey(),
  userId: uuid('user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const organizationMemberships = taali.table('organization_memberships', {
  id: uuid('id').primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  userId: uuid('user_id').notNull(),
  status: varchar('status', { length: 20 }).notNull(),
});

export const roles = taali.table('roles', {
  id: uuid('id').primaryKey(),
  code: varchar('code', { length: 80 }).notNull(),
  title: varchar('title', { length: 160 }).notNull(),
  isSystem: boolean('is_system').notNull(),
});

export const permissions = taali.table('permissions', {
  id: uuid('id').primaryKey(),
  code: varchar('code', { length: 120 }).notNull(),
  domain: varchar('domain', { length: 80 }).notNull(),
  description: text('description').notNull(),
});

export const membershipRoles = taali.table('membership_roles', {
  membershipId: uuid('membership_id').notNull(),
  organizationId: uuid('organization_id').notNull(),
  userId: uuid('user_id').notNull(),
  roleId: uuid('role_id').notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.membershipId, table.roleId] }),
}));

export const rolePermissions = taali.table('role_permissions', {
  roleId: uuid('role_id').notNull(),
  permissionId: uuid('permission_id').notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.roleId, table.permissionId] }),
}));

export const directoryProfiles = taali.table('directory_profiles', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull(),
  directoryCode: varchar('directory_code', { length: 32 }).notNull(),
  directoryType: varchar('directory_type', { length: 32 }).notNull(),
  phone: varchar('phone', { length: 40 }),
  specialties: text('specialties').array().notNull(),
  qualificationStatus: varchar('qualification_status', { length: 20 }).notNull(),
  isActive: boolean('is_active').notNull(),
  experienceYears: integer('experience_years'),
  createdBy: uuid('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
}, (table) => ({
  userUnique: uniqueIndex('directory_profiles_user_id_key').on(table.userId),
  codeUnique: uniqueIndex('directory_profiles_directory_code_key').on(table.directoryCode),
  typeActiveIdx: index('directory_profiles_type_active_idx')
    .on(table.directoryType, table.isActive, table.qualificationStatus),
}));

export const platformRoleAssignments = taali.table('platform_role_assignments', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull(),
  roleId: uuid('role_id').notNull(),
  scopeType: varchar('scope_type', { length: 20 }).notNull(),
  scopeId: uuid('scope_id'),
  grantedBy: uuid('granted_by'),
  grantedAt: timestamp('granted_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
}, (table) => ({
  activeUnique: uniqueIndex('platform_role_assignments_active_uq')
    .on(table.userId, table.roleId, table.scopeType,
      sql`COALESCE(${table.scopeId}, '00000000-0000-0000-0000-000000000000'::uuid)`)
    .where(sql`${table.revokedAt} IS NULL`),
  scopeIdx: index('platform_role_assignments_scope_idx')
    .on(table.scopeType, table.scopeId, table.userId)
    .where(sql`${table.revokedAt} IS NULL`),
}));

export const accountInvitations = taali.table('account_invitations', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull(),
  email: varchar('email', { length: 320 }).notNull(),
  tokenHash: varchar('token_hash', { length: 64 }).notNull(),
  status: varchar('status', { length: 20 }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  createdBy: uuid('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
}, (table) => ({
  tokenUnique: uniqueIndex('account_invitations_token_hash_key').on(table.tokenHash),
  oneOpenPerUser: uniqueIndex('account_invitations_one_open_per_user_uq')
    .on(table.userId)
    .where(sql`${table.status} IN ('pending', 'sent')`),
  expiryIdx: index('account_invitations_expiry_idx')
    .on(table.expiresAt)
    .where(sql`${table.status} IN ('pending', 'sent')`),
}));

// Native authentication credentials.
// SQL CHECK constraints are defined in migration 0009.
export const userAuthCredentials = taali.table(
  'user_auth_credentials',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'restrict' }),

    passwordHash: varchar('password_hash', { length: 255 }).notNull(),

    mustChangePassword: boolean('must_change_password')
      .notNull()
      .default(true),

    temporaryPasswordExpiresAt: timestamp(
      'temporary_password_expires_at',
      { withTimezone: true },
    ),

    passwordChangedAt: timestamp(
      'password_changed_at',
      { withTimezone: true },
    ),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    temporaryExpiryIdx: index(
      'user_auth_credentials_temporary_expiry_idx',
    )
      .on(table.temporaryPasswordExpiresAt)
      .where(sql`${table.temporaryPasswordExpiresAt} IS NOT NULL`),
  }),
);

// Server-side sessions. Only token hashes are persisted.
export const authSessions = taali.table(
  'auth_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),

    tokenHash: varchar('token_hash', { length: 64 }).notNull(),

    familyId: uuid('family_id').notNull(),

    sessionType: varchar('session_type', { length: 32 })
      .notNull()
      .default('standard'),

    expiresAt: timestamp('expires_at', { withTimezone: true })
      .notNull(),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),

    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),

    revokedAt: timestamp('revoked_at', { withTimezone: true }),

    replacedBySessionId: uuid('replaced_by_session_id')
      .references(
        (): AnyPgColumn => authSessions.id,
        { onDelete: 'set null' },
      ),

    userAgent: text('user_agent'),
  },
  (table) => ({
    tokenUnique: uniqueIndex('auth_sessions_token_hash_key')
      .on(table.tokenHash),

    userActiveIdx: index('auth_sessions_user_active_idx')
      .on(table.userId, table.expiresAt)
      .where(sql`${table.revokedAt} IS NULL`),

    familyIdx: index('auth_sessions_family_idx')
      .on(table.familyId),

    expiryIdx: index('auth_sessions_expiry_idx')
      .on(table.expiresAt),
  }),
);

// Login throttling. identifierHash stores an HMAC-SHA-256 digest,
// never a raw email address or IP address.
export const authLoginThrottles = taali.table(
  'auth_login_throttles',
  {
    identifierHash: varchar('identifier_hash', { length: 64 })
      .primaryKey(),

    failedAttempts: integer('failed_attempts')
      .notNull()
      .default(0),

    windowStartedAt: timestamp('window_started_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    lockedUntil: timestamp('locked_until', { withTimezone: true }),

    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    lockedIdx: index('auth_login_throttles_locked_idx')
      .on(table.lockedUntil)
      .where(sql`${table.lockedUntil} IS NOT NULL`),
  }),
);

// Password recovery tokens (hash only) and security e-mail delivery log.
export const passwordResetTokens = taali.table('password_reset_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  tokenHash: varchar('token_hash', { length: 64 }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  tokenUnique: uniqueIndex('password_reset_tokens_token_hash_key').on(table.tokenHash),
  userIdx: index('password_reset_tokens_user_idx').on(table.userId, table.createdAt),
}));

export const emailOutbox = taali.table('email_outbox', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  toEmail: varchar('to_email', { length: 320 }).notNull(),
  kind: varchar('kind', { length: 32 }).notNull(),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  attempts: integer('attempts').notNull().default(0),
  lastError: varchar('last_error', { length: 200 }),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp('sent_at', { withTimezone: true }),
});
