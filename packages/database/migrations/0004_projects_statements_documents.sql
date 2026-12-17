BEGIN;
SET search_path = taali, public;

CREATE TABLE award_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  code varchar(80) NOT NULL,
  title varchar(200) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'planned'
    CHECK(status IN ('planned','open','closed','archived')),
  starts_on date,
  ends_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id, code),
  UNIQUE(id, organization_id),
  CHECK(ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on)
);

CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  award_cycle_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  code varchar(80) NOT NULL,
  title varchar(240) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','statement_in_progress','submitted','assessment_in_progress','consensus','completed','cancelled')),
  starts_on date,
  ends_on date,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id, code),
  UNIQUE(id, organization_id),
  UNIQUE(id, organization_id, model_version_id),
  FOREIGN KEY(award_cycle_id, organization_id)
    REFERENCES award_cycles(id, organization_id) ON DELETE RESTRICT,
  FOREIGN KEY(model_version_id)
    REFERENCES model_versions(id) ON DELETE RESTRICT,
  CHECK(ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on)
);

CREATE TABLE project_members (
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  member_role varchar(40) NOT NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(project_id, user_id),
  FOREIGN KEY(project_id, organization_id)
    REFERENCES projects(id, organization_id) ON DELETE CASCADE,
  FOREIGN KEY(organization_id, user_id)
    REFERENCES organization_memberships(organization_id, user_id) ON DELETE RESTRICT
);

CREATE TABLE statements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','in_review','submitted','locked','withdrawn')),
  current_version_no integer NOT NULL DEFAULT 1 CHECK(current_version_no > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(project_id),
  UNIQUE(id, project_id, organization_id, model_version_id),
  FOREIGN KEY(project_id, organization_id, model_version_id)
    REFERENCES projects(id, organization_id, model_version_id) ON DELETE RESTRICT
);

CREATE TABLE statement_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  statement_id uuid NOT NULL,
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  version_no integer NOT NULL CHECK(version_no > 0),
  status varchar(20) NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','submitted','superseded')),
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  content_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE(statement_id, version_no),
  UNIQUE(id, project_id, organization_id, model_version_id),
  FOREIGN KEY(statement_id, project_id, organization_id, model_version_id)
    REFERENCES statements(id, project_id, organization_id, model_version_id) ON DELETE RESTRICT
);

CREATE TABLE statement_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  statement_version_id uuid NOT NULL,
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  criterion_id uuid NOT NULL,
  subcriterion_id uuid,
  title varchar(240) NOT NULL,
  body text,
  display_order integer NOT NULL DEFAULT 1 CHECK(display_order > 0),
  FOREIGN KEY(statement_version_id, project_id, organization_id, model_version_id)
    REFERENCES statement_versions(id, project_id, organization_id, model_version_id) ON DELETE CASCADE,
  FOREIGN KEY(criterion_id, model_version_id)
    REFERENCES criteria(id, model_version_id) ON DELETE RESTRICT,
  FOREIGN KEY(subcriterion_id, model_version_id)
    REFERENCES subcriteria(id, model_version_id) ON DELETE RESTRICT,
  UNIQUE(statement_version_id, criterion_id, subcriterion_id),
  UNIQUE(id, organization_id)
);

CREATE TABLE documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  uploaded_by uuid REFERENCES users(id) ON DELETE SET NULL,
  storage_provider varchar(40) NOT NULL,
  storage_key text NOT NULL,
  original_filename varchar(500) NOT NULL,
  media_type varchar(160),
  byte_size bigint NOT NULL CHECK(byte_size >= 0),
  checksum_sha256 char(64),
  malware_scan_status varchar(20) NOT NULL DEFAULT 'pending'
    CHECK(malware_scan_status IN ('pending','clean','infected','failed','not_required')),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE(organization_id, storage_provider, storage_key),
  UNIQUE(id, organization_id)
);

CREATE TABLE statement_evidence (
  statement_section_id uuid NOT NULL REFERENCES statement_sections(id) ON DELETE CASCADE,
  document_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  evidence_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(statement_section_id, document_id),
  FOREIGN KEY(document_id, organization_id)
    REFERENCES documents(id, organization_id) ON DELETE RESTRICT,
  FOREIGN KEY(statement_section_id, organization_id)
    REFERENCES statement_sections(id, organization_id) ON DELETE CASCADE
);

CREATE INDEX projects_org_status_idx ON projects(organization_id,status);
CREATE INDEX projects_model_version_idx ON projects(model_version_id);
CREATE INDEX statement_versions_project_idx ON statement_versions(project_id,version_no DESC);
CREATE INDEX documents_org_created_idx ON documents(organization_id,created_at DESC);

INSERT INTO schema_migrations(version, description)
VALUES ('0004','award cycles, projects, statements and documents') ON CONFLICT DO NOTHING;
COMMIT;
