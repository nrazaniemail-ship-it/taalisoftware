BEGIN;

SET search_path = taali, public;

-- Center-side assessment team of a project: exactly one lead assessor and three
-- assessors, all directory users of the Center (not members of the organization).
CREATE TABLE project_assessor_team (
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  team_role varchar(20) NOT NULL CHECK (team_role IN ('lead_assessor','assessor')),
  assigned_by uuid REFERENCES users(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, user_id),
  FOREIGN KEY (project_id, organization_id)
    REFERENCES projects(id, organization_id) ON DELETE CASCADE
);
-- At most one lead assessor per project.
CREATE UNIQUE INDEX project_assessor_team_one_lead
  ON project_assessor_team(project_id) WHERE team_role = 'lead_assessor';
CREATE INDEX project_assessor_team_user_idx ON project_assessor_team(user_id);

INSERT INTO schema_migrations (version, description)
VALUES ('0013', 'project assessment team (lead assessor and assessors)')
ON CONFLICT (version) DO NOTHING;

COMMIT;
