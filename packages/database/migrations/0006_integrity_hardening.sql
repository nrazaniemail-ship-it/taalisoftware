BEGIN;
SET search_path = taali, public;

-- Validate that an assessor's score belongs to the exact assignment and criterion.
CREATE OR REPLACE FUNCTION validate_score_assignment()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_assessor uuid; v_criterion uuid; v_project uuid;
BEGIN
  SELECT assessor_user_id, criterion_id, project_id
    INTO v_assessor, v_criterion, v_project
  FROM assessment_assignments WHERE id=NEW.assignment_id;
  IF v_assessor IS DISTINCT FROM NEW.assessor_user_id
     OR v_criterion IS DISTINCT FROM NEW.criterion_id
     OR v_project IS DISTINCT FROM NEW.project_id THEN
    RAISE EXCEPTION 'Score does not match assessor assignment';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER assessment_score_assignment_guard
BEFORE INSERT OR UPDATE ON assessment_scores
FOR EACH ROW EXECUTE FUNCTION validate_score_assignment();

-- Ensure model version can only transition to published after it has a scoring scheme
-- and at least one criterion. Business approval remains a Backend workflow.
CREATE OR REPLACE FUNCTION validate_model_publication()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status='published' AND OLD.status IS DISTINCT FROM 'published' THEN
    IF NOT EXISTS (SELECT 1 FROM criteria c WHERE c.model_version_id=NEW.id) THEN
      RAISE EXCEPTION 'Cannot publish model version without criteria';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM scoring_schemes s WHERE s.model_version_id=NEW.id) THEN
      RAISE EXCEPTION 'Cannot publish model version without scoring scheme';
    END IF;
    IF NEW.published_at IS NULL THEN
      RAISE EXCEPTION 'published_at is required';
    END IF;
  END IF;
  IF OLD.status IN ('published','retired') AND
     (NEW.model_id,NEW.version_no,NEW.title,NEW.total_score,NEW.scoring_method_code,
      NEW.scoring_algorithm_version,NEW.effective_from,NEW.effective_to)
     IS DISTINCT FROM
     (OLD.model_id,OLD.version_no,OLD.title,OLD.total_score,OLD.scoring_method_code,
      OLD.scoring_algorithm_version,OLD.effective_from,OLD.effective_to) THEN
    RAISE EXCEPTION 'Published/retired model version metadata is immutable';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER model_version_publication_guard
BEFORE UPDATE ON model_versions
FOR EACH ROW EXECUTE FUNCTION validate_model_publication();

-- Prevent mutation of score bands after publication.
CREATE OR REPLACE FUNCTION prevent_published_scheme_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_id uuid; v_status text;
BEGIN
  v_id := CASE WHEN TG_OP='DELETE' THEN OLD.scoring_scheme_id ELSE NEW.scoring_scheme_id END;
  SELECT mv.status INTO v_status
  FROM scoring_schemes ss JOIN model_versions mv ON mv.id=ss.model_version_id
  WHERE ss.id=v_id;
  IF v_status IN ('published','retired') THEN
    RAISE EXCEPTION 'Scoring scheme for published/retired model is immutable';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
CREATE TRIGGER scoring_bands_immutable
BEFORE INSERT OR UPDATE OR DELETE ON scoring_bands
FOR EACH ROW EXECUTE FUNCTION prevent_published_scheme_mutation();

-- Protect the scoring scheme row itself, not only its bands.
CREATE OR REPLACE FUNCTION prevent_published_scheme_row_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_id uuid; v_status text;
BEGIN
  v_id := CASE WHEN TG_OP='DELETE' THEN OLD.model_version_id ELSE NEW.model_version_id END;
  SELECT status INTO v_status FROM model_versions WHERE id=v_id;
  IF v_status IN ('published','retired') THEN
    RAISE EXCEPTION 'Scoring scheme for published/retired model is immutable';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
CREATE TRIGGER scoring_scheme_row_immutable
BEFORE INSERT OR UPDATE OR DELETE ON scoring_schemes
FOR EACH ROW EXECUTE FUNCTION prevent_published_scheme_row_mutation();

-- Audit is append-only for application roles; table owner/superuser can still alter it.
CREATE OR REPLACE FUNCTION reject_audit_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only';
END $$;
CREATE TRIGGER audit_events_no_update_delete
BEFORE UPDATE OR DELETE ON audit_events
FOR EACH ROW EXECUTE FUNCTION reject_audit_mutation();

-- Helpful indexes for common tenant-scoped access patterns.
CREATE INDEX IF NOT EXISTS statements_org_status_idx ON statements(organization_id,status);
CREATE INDEX IF NOT EXISTS assessments_org_status_idx ON assessments(organization_id,status);
CREATE INDEX IF NOT EXISTS reports_assessment_time_idx ON assessment_reports(assessment_id,generated_at DESC);
CREATE INDEX IF NOT EXISTS project_members_user_idx ON project_members(user_id,project_id);

INSERT INTO schema_migrations(version, description)
VALUES ('0006','composite integrity guards and immutability rules') ON CONFLICT DO NOTHING;
COMMIT;
