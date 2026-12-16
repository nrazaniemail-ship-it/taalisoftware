BEGIN;
SET search_path = taali, public;

CREATE TABLE roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(80) NOT NULL UNIQUE,
  title varchar(160) NOT NULL,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(120) NOT NULL UNIQUE,
  domain varchar(80) NOT NULL,
  description text NOT NULL
);

CREATE TABLE role_permissions (
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY(role_id, permission_id)
);

CREATE TABLE organization_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status varchar(20) NOT NULL DEFAULT 'active'
    CHECK (status IN ('invited','active','suspended','ended')),
  joined_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id, user_id),
  UNIQUE(id, organization_id, user_id)
);

CREATE TABLE membership_roles (
  membership_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  granted_by uuid REFERENCES users(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(membership_id, role_id),
  FOREIGN KEY(membership_id, organization_id, user_id)
    REFERENCES organization_memberships(id, organization_id, user_id) ON DELETE CASCADE
);

CREATE TABLE audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid REFERENCES organizations(id) ON DELETE RESTRICT,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  event_type varchar(120) NOT NULL,
  entity_type varchar(100) NOT NULL,
  entity_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  request_id varchar(100),
  ip_address inet,
  user_agent text,
  before_data jsonb,
  after_data jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX audit_events_org_time_idx ON audit_events(organization_id, occurred_at DESC);
CREATE INDEX audit_events_entity_idx ON audit_events(entity_type, entity_id, occurred_at DESC);
CREATE INDEX memberships_user_idx ON organization_memberships(user_id, status);
CREATE INDEX membership_roles_org_role_idx ON membership_roles(organization_id, role_id);

INSERT INTO roles(code,title,is_system) VALUES
 ('platform_admin','مدیر کل سامانه',true),
 ('org_admin','مدیر سازمان',true),
 ('statement_editor','کارشناس تدوین اظهارنامه',true),
 ('assessor','ارزیاب',true),
 ('lead_assessor','سرارزیاب',true),
 ('improvement_owner','مسئول بهبود',true),
 ('viewer','مشاهده‌گر',true)
ON CONFLICT(code) DO NOTHING;

INSERT INTO permissions(code,domain,description) VALUES
 ('organization.read','organization','مشاهده اطلاعات سازمان'),
 ('organization.manage','organization','مدیریت اطلاعات سازمان'),
 ('membership.manage','identity','مدیریت عضویت و نقش‌های سازمان'),
 ('model.read','model','مشاهده مدل تعالی'),
 ('model.manage_draft','model','ویرایش پیش‌نویس مدل تعالی'),
 ('model.publish','model','تأیید و انتشار نسخه مدل تعالی'),
 ('project.read','project','مشاهده پروژه'),
 ('project.manage','project','مدیریت پروژه و دوره'),
 ('statement.read','statement','مشاهده اظهارنامه'),
 ('statement.edit','statement','ویرایش اظهارنامه'),
 ('statement.submit','statement','ارسال و تثبیت اظهارنامه'),
 ('document.manage','document','مدیریت مستندات و شواهد'),
 ('assessment.read','assessment','مشاهده ارزیابی'),
 ('assessment.assign','assessment','تخصیص ارزیاب و معیار'),
 ('assessment.score','assessment','ثبت امتیاز و یافته'),
 ('assessment.consensus','assessment','مدیریت جلسه و نتیجه اجماع'),
 ('assessment.finalize','assessment','نهایی‌سازی ارزیابی'),
 ('analytics.read','analytics','مشاهده تحلیل و گزارش'),
 ('improvement.manage','improvement','مدیریت اقدامات بهبود'),
 ('audit.read','audit','مشاهده سوابق ممیزی')
ON CONFLICT(code) DO NOTHING;

-- Role grants are intentionally conservative. Add organization/project scope checks in Backend.
INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
WHERE r.code='platform_admin'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code IN
 ('organization.read','organization.manage','membership.manage','model.read',
  'project.read','project.manage','statement.read','statement.edit','statement.submit',
  'document.manage','assessment.read','assessment.assign','analytics.read',
  'improvement.manage','audit.read')
WHERE r.code='org_admin' ON CONFLICT DO NOTHING;

INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code IN
 ('organization.read','project.read','model.read','statement.read','statement.edit',
  'document.manage')
WHERE r.code='statement_editor' ON CONFLICT DO NOTHING;

INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code IN
 ('organization.read','project.read','model.read','statement.read','document.manage',
  'assessment.read','assessment.score','analytics.read')
WHERE r.code='assessor' ON CONFLICT DO NOTHING;

INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code IN
 ('organization.read','project.read','model.read','statement.read','document.manage',
  'assessment.read','assessment.assign','assessment.score','assessment.consensus',
  'assessment.finalize','analytics.read')
WHERE r.code='lead_assessor' ON CONFLICT DO NOTHING;

INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code IN
 ('organization.read','project.read','analytics.read','improvement.manage')
WHERE r.code='improvement_owner' ON CONFLICT DO NOTHING;

INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code IN
 ('organization.read','project.read','model.read','statement.read','assessment.read','analytics.read')
WHERE r.code='viewer' ON CONFLICT DO NOTHING;

INSERT INTO schema_migrations(version, description)
VALUES ('0002','identity, RBAC and audit foundation') ON CONFLICT DO NOTHING;
COMMIT;
