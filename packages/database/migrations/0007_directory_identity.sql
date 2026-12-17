BEGIN;
SET search_path = taali, public;

-- Stable, independent login identifier. Existing users remain nullable until provisioned.
ALTER TABLE users ADD COLUMN username varchar(32);
CREATE UNIQUE INDEX users_username_lower_uq
  ON users (lower(username)) WHERE username IS NOT NULL;

CREATE TABLE directory_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  directory_code varchar(32) NOT NULL UNIQUE,
  directory_type varchar(32) NOT NULL
    CHECK (directory_type IN ('assessor','center_staff','organization_contact')),
  phone varchar(40),
  specialties text[] NOT NULL DEFAULT ARRAY[]::text[],
  qualification_status varchar(20) NOT NULL DEFAULT 'pending'
    CHECK (qualification_status IN ('pending','qualified','suspended','expired')),
  is_active boolean NOT NULL DEFAULT true,
  experience_years integer CHECK (experience_years IS NULL OR experience_years >= 0),
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX directory_profiles_type_active_idx
  ON directory_profiles(directory_type, is_active, qualification_status);

-- Global, organization and project role grants are distinct from organization membership
-- and from assessment scope/assignment.
CREATE TABLE platform_role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  scope_type varchar(20) NOT NULL
    CHECK (scope_type IN ('center','organization','project')),
  scope_id uuid,
  granted_by uuid REFERENCES users(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CHECK (
    (scope_type = 'center' AND scope_id IS NULL)
    OR (scope_type IN ('organization','project') AND scope_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX platform_role_assignments_active_uq
  ON platform_role_assignments(user_id, role_id, scope_type, COALESCE(scope_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE revoked_at IS NULL;
CREATE INDEX platform_role_assignments_scope_idx
  ON platform_role_assignments(scope_type, scope_id, user_id)
  WHERE revoked_at IS NULL;

CREATE TABLE account_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  email varchar(320) NOT NULL,
  token_hash char(64) NOT NULL UNIQUE,
  status varchar(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','sent','accepted','expired','revoked','failed')),
  expires_at timestamptz NOT NULL,
  sent_at timestamptz,
  accepted_at timestamptz,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at)
);
CREATE UNIQUE INDEX account_invitations_one_open_per_user_uq
  ON account_invitations(user_id)
  WHERE status IN ('pending','sent');
CREATE INDEX account_invitations_expiry_idx
  ON account_invitations(expires_at)
  WHERE status IN ('pending','sent');

INSERT INTO roles(code,title,is_system) VALUES
 ('nejat_admin','مدیر نرم‌افزار نجات',true),
 ('nejat_expert','کارشناس نرم‌افزار نجات',true),
 ('organization_excellence_officer','مسئول تعالی سازمانی',true)
ON CONFLICT(code) DO NOTHING;

INSERT INTO permissions(code,domain,description) VALUES
 ('center.portal.access','center','ورود به محیط مرکز تعالی سازمانی'),
 ('organization.portal.access','organization','ورود به درگاه تعالی سازمان‌ها'),
 ('directory.read','directory','مشاهده دایرکتوری افراد'),
 ('directory.manage','directory','مدیریت دایرکتوری افراد'),
 ('account.invite','identity','صدور و ارسال دعوت‌نامه حساب'),
 ('account.manage','identity','مدیریت وضعیت و دسترسی حساب‌ها'),
 ('role.assign.center','identity','اعطا و لغو نقش‌های سطح مرکز')
ON CONFLICT(code) DO NOTHING;

INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
WHERE r.code='nejat_admin'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code IN
 ('center.portal.access','directory.read','directory.manage','account.invite',
  'account.manage','role.assign.center','organization.read','organization.manage',
  'project.read','project.manage','statement.read','statement.edit','assessment.read',
  'assessment.assign','assessment.score','assessment.consensus','assessment.finalize',
  'analytics.read','audit.read')
WHERE r.code='nejat_expert'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p
  ON p.code IN ('organization.portal.access','organization.read','project.read',
                'statement.read','statement.edit','statement.submit','document.manage')
WHERE r.code='organization_excellence_officer'
ON CONFLICT DO NOTHING;

-- Existing assessor and lead_assessor roles remain the canonical codes.
-- Portal access is not granted globally here: project-scoped assignment and access
-- policy must be enforced by the project authorization layer.

INSERT INTO schema_migrations(version, description)
VALUES ('0007','directory identities, scoped role assignments and account invitations')
ON CONFLICT DO NOTHING;
COMMIT;
