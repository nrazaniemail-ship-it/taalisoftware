BEGIN;

SET search_path = taali, public;

-- Organization-portal user management and project submissions to the Center.
INSERT INTO permissions(code,domain,description) VALUES
 ('organization.users.manage','organization','تعریف پروفایل و صدور نام کاربری/رمز ورود کاربران همان سازمان'),
 ('submission.create','submission','ارسال پروژه تکمیل‌شده از درگاه سازمان به مرکز'),
 ('submission.read','submission','مشاهده پروژه‌های ارسال‌شده'),
 ('submission.review','submission','بررسی، پذیرش یا برگشت پروژه‌های ارسالی سازمان‌ها در مرکز')
ON CONFLICT(code) DO NOTHING;

-- The organization portal manager (مسئول تعالی سازمانی) manages only users of its own organization.
INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p
  ON p.code IN ('organization.users.manage','submission.create','submission.read','organization.read')
WHERE r.code='organization_excellence_officer'
ON CONFLICT DO NOTHING;

-- Other organization roles may enter the portal; they cannot manage users.
INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p
  ON p.code IN ('organization.portal.access','organization.read','project.read','submission.read')
WHERE r.code IN ('statement_editor','viewer')
ON CONFLICT DO NOTHING;
INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code = 'submission.create'
WHERE r.code = 'statement_editor'
ON CONFLICT DO NOTHING;

-- Center supervision.
INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code IN ('submission.read','submission.review')
WHERE r.code IN ('nejat_admin','nejat_expert')
ON CONFLICT DO NOTHING;

CREATE TABLE project_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id uuid NOT NULL,
  kind varchar(16) NOT NULL CHECK (kind IN ('statement','assessment')),
  title varchar(240) NOT NULL,
  payload jsonb NOT NULL,
  payload_sha256 char(64) NOT NULL,
  payload_bytes integer NOT NULL CHECK (payload_bytes > 0),
  status varchar(16) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','accepted','returned')),
  review_note varchar(1000),
  submitted_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  FOREIGN KEY (project_id, organization_id)
    REFERENCES projects(id, organization_id) ON DELETE RESTRICT,
  CHECK ((status = 'pending' AND reviewed_at IS NULL)
      OR (status <> 'pending' AND reviewed_at IS NOT NULL))
);
CREATE INDEX project_submissions_org_idx ON project_submissions(organization_id, submitted_at DESC);
CREATE INDEX project_submissions_status_idx ON project_submissions(status, submitted_at DESC);

-- A submitted document is an immutable version: only the review fields may change.
CREATE FUNCTION project_submissions_immutable() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'project_submissions rows cannot be deleted';
  END IF;
  IF NEW.payload IS DISTINCT FROM OLD.payload
     OR NEW.payload_sha256 IS DISTINCT FROM OLD.payload_sha256
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.project_id IS DISTINCT FROM OLD.project_id
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by THEN
    RAISE EXCEPTION 'submitted document content is immutable';
  END IF;
  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'a reviewed submission cannot be reviewed again';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER project_submissions_immutable_trg
  BEFORE UPDATE OR DELETE ON project_submissions
  FOR EACH ROW EXECUTE FUNCTION project_submissions_immutable();

INSERT INTO schema_migrations (version, description)
VALUES ('0012', 'organization portal user management permissions and project submissions')
ON CONFLICT (version) DO NOTHING;

COMMIT;
