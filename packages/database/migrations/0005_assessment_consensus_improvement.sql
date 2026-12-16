BEGIN;
SET search_path = taali, public;

CREATE TABLE assessment_teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  title varchar(180) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'active'
    CHECK(status IN ('active','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id, project_id, organization_id, model_version_id),
  FOREIGN KEY(project_id, organization_id, model_version_id)
    REFERENCES projects(id, organization_id, model_version_id) ON DELETE RESTRICT
);

CREATE TABLE assessment_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_team_id uuid NOT NULL,
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  criterion_id uuid NOT NULL,
  assessor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assignment_role varchar(30) NOT NULL DEFAULT 'assessor'
    CHECK(assignment_role IN ('assessor','lead_assessor','observer')),
  status varchar(20) NOT NULL DEFAULT 'assigned'
    CHECK(status IN ('assigned','accepted','in_progress','submitted','reassigned','cancelled')),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(project_id, criterion_id, assessor_user_id),
  UNIQUE(id, project_id, organization_id, model_version_id),
  FOREIGN KEY(assessment_team_id, project_id, organization_id, model_version_id)
    REFERENCES assessment_teams(id, project_id, organization_id, model_version_id) ON DELETE RESTRICT,
  FOREIGN KEY(criterion_id, model_version_id)
    REFERENCES criteria(id, model_version_id) ON DELETE RESTRICT
);

CREATE TABLE assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  statement_version_id uuid NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'in_progress'
    CHECK(status IN ('in_progress','submitted','under_consensus','finalized','cancelled')),
  opened_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  finalized_at timestamptz,
  UNIQUE(id, project_id, organization_id, model_version_id),
  FOREIGN KEY(project_id, organization_id, model_version_id)
    REFERENCES projects(id, organization_id, model_version_id) ON DELETE RESTRICT,
  FOREIGN KEY(statement_version_id, project_id, organization_id, model_version_id)
    REFERENCES statement_versions(id, project_id, organization_id, model_version_id) ON DELETE RESTRICT,
  CHECK(status <> 'finalized' OR finalized_at IS NOT NULL)
);

CREATE TABLE assessment_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL,
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  criterion_id uuid NOT NULL,
  assessor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assignment_id uuid NOT NULL,
  raw_score numeric(12,4) NOT NULL,
  rationale text,
  scoring_algorithm_version varchar(80) NOT NULL,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(assessment_id, criterion_id, assessor_user_id),
  UNIQUE(id, assessment_id, project_id, organization_id, model_version_id),
  FOREIGN KEY(assessment_id, project_id, organization_id, model_version_id)
    REFERENCES assessments(id, project_id, organization_id, model_version_id) ON DELETE RESTRICT,
  FOREIGN KEY(criterion_id, model_version_id)
    REFERENCES criteria(id, model_version_id) ON DELETE RESTRICT,
  FOREIGN KEY(assignment_id, project_id, organization_id, model_version_id)
    REFERENCES assessment_assignments(id, project_id, organization_id, model_version_id) ON DELETE RESTRICT
);

CREATE TABLE assessment_findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL,
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  criterion_id uuid NOT NULL,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  finding_type varchar(24) NOT NULL CHECK(finding_type IN ('strength','improvement_area','observation')),
  title varchar(240) NOT NULL,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(assessment_id, project_id, organization_id, model_version_id)
    REFERENCES assessments(id, project_id, organization_id, model_version_id) ON DELETE RESTRICT,
  FOREIGN KEY(criterion_id, model_version_id)
    REFERENCES criteria(id, model_version_id) ON DELETE RESTRICT,
  UNIQUE(id, organization_id)
);

CREATE TABLE consensus_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL,
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  session_no integer NOT NULL CHECK(session_no > 0),
  status varchar(20) NOT NULL DEFAULT 'scheduled'
    CHECK(status IN ('scheduled','in_progress','completed','cancelled')),
  scheduled_at timestamptz,
  completed_at timestamptz,
  minutes jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE(assessment_id, session_no),
  UNIQUE(id, assessment_id, project_id, organization_id, model_version_id),
  FOREIGN KEY(assessment_id, project_id, organization_id, model_version_id)
    REFERENCES assessments(id, project_id, organization_id, model_version_id) ON DELETE RESTRICT
);

CREATE TABLE consensus_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consensus_session_id uuid NOT NULL,
  assessment_id uuid NOT NULL,
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  criterion_id uuid NOT NULL,
  final_score numeric(12,4) NOT NULL,
  rationale text,
  agreed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  agreed_at timestamptz,
  UNIQUE(consensus_session_id, criterion_id),
  UNIQUE(id, assessment_id, project_id, organization_id, model_version_id),
  FOREIGN KEY(consensus_session_id, assessment_id, project_id, organization_id, model_version_id)
    REFERENCES consensus_sessions(id, assessment_id, project_id, organization_id, model_version_id) ON DELETE RESTRICT,
  FOREIGN KEY(criterion_id, model_version_id)
    REFERENCES criteria(id, model_version_id) ON DELETE RESTRICT
);

CREATE TABLE assessment_calculations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL,
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  calculation_version varchar(80) NOT NULL,
  input_snapshot jsonb NOT NULL,
  result_snapshot jsonb NOT NULL,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  calculated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  is_final boolean NOT NULL DEFAULT false,
  UNIQUE(id, assessment_id, project_id, organization_id, model_version_id),
  FOREIGN KEY(assessment_id, project_id, organization_id, model_version_id)
    REFERENCES assessments(id, project_id, organization_id, model_version_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX one_final_calculation_per_assessment
ON assessment_calculations(assessment_id) WHERE is_final;

CREATE TABLE improvement_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  project_id uuid,
  source_finding_id uuid,
  code varchar(80) NOT NULL,
  title varchar(240) NOT NULL,
  description text,
  owner_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  status varchar(24) NOT NULL DEFAULT 'proposed'
    CHECK(status IN ('proposed','approved','in_progress','on_hold','completed','cancelled')),
  priority varchar(20) CHECK(priority IN ('low','medium','high','critical')),
  due_date date,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id, code),
  FOREIGN KEY(project_id, organization_id)
    REFERENCES projects(id, organization_id) ON DELETE RESTRICT,
  FOREIGN KEY(source_finding_id, organization_id)
    REFERENCES assessment_findings(id, organization_id) ON DELETE RESTRICT,
  CHECK(status <> 'completed' OR completed_at IS NOT NULL)
);

CREATE TABLE assessment_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL,
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  model_version_id uuid NOT NULL,
  report_type varchar(40) NOT NULL,
  document_id uuid,
  generated_at timestamptz NOT NULL DEFAULT now(),
  generated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
  FOREIGN KEY(assessment_id, project_id, organization_id, model_version_id)
    REFERENCES assessments(id, project_id, organization_id, model_version_id) ON DELETE RESTRICT,
  FOREIGN KEY(document_id, organization_id)
    REFERENCES documents(id, organization_id) ON DELETE RESTRICT
);

CREATE INDEX assignments_project_criterion_idx ON assessment_assignments(project_id,criterion_id);
CREATE INDEX scores_assessment_criterion_idx ON assessment_scores(assessment_id,criterion_id);
CREATE INDEX findings_assessment_type_idx ON assessment_findings(assessment_id,finding_type);
CREATE INDEX consensus_assessment_idx ON consensus_sessions(assessment_id,session_no);
CREATE INDEX improvement_org_status_idx ON improvement_actions(organization_id,status,due_date);
CREATE INDEX calculations_assessment_time_idx ON assessment_calculations(assessment_id,calculated_at DESC);

INSERT INTO schema_migrations(version, description)
VALUES ('0005','assessment, scoring, consensus and improvement') ON CONFLICT DO NOTHING;
COMMIT;
