BEGIN;
SET search_path = taali, public;

CREATE TABLE excellence_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(80) NOT NULL UNIQUE,
  title varchar(200) NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE model_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES excellence_models(id) ON DELETE RESTRICT,
  version_no varchar(40) NOT NULL,
  title varchar(200) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','in_review','published','retired')),
  effective_from date,
  effective_to date,
  total_score numeric(12,4),
  scoring_method_code varchar(80),
  scoring_algorithm_version varchar(80),
  published_at timestamptz,
  published_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(model_id, version_no),
  UNIQUE(id, model_id),
  CHECK(effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from),
  CHECK((status <> 'published') OR published_at IS NOT NULL)
);

CREATE TABLE criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_version_id uuid NOT NULL REFERENCES model_versions(id) ON DELETE RESTRICT,
  code varchar(40) NOT NULL,
  title varchar(240) NOT NULL,
  description text,
  display_order integer NOT NULL CHECK(display_order > 0),
  weight numeric(12,4) NOT NULL CHECK(weight >= 0),
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE(model_version_id, code),
  UNIQUE(id, model_version_id),
  UNIQUE(model_version_id, display_order)
);

CREATE TABLE subcriteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_version_id uuid NOT NULL,
  criterion_id uuid NOT NULL,
  code varchar(50) NOT NULL,
  title varchar(240) NOT NULL,
  description text,
  display_order integer NOT NULL CHECK(display_order > 0),
  UNIQUE(criterion_id, code),
  UNIQUE(id, model_version_id),
  FOREIGN KEY(criterion_id, model_version_id)
    REFERENCES criteria(id, model_version_id) ON DELETE RESTRICT
);

CREATE TABLE guidance_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_version_id uuid NOT NULL,
  criterion_id uuid NOT NULL,
  subcriterion_id uuid,
  code varchar(80) NOT NULL,
  title varchar(240) NOT NULL,
  description text,
  display_order integer NOT NULL DEFAULT 1 CHECK(display_order > 0),
  FOREIGN KEY(criterion_id, model_version_id)
    REFERENCES criteria(id, model_version_id) ON DELETE RESTRICT,
  FOREIGN KEY(subcriterion_id, model_version_id)
    REFERENCES subcriteria(id, model_version_id) ON DELETE RESTRICT,
  UNIQUE(model_version_id, code)
);

CREATE TABLE scoring_schemes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_version_id uuid NOT NULL UNIQUE REFERENCES model_versions(id) ON DELETE RESTRICT,
  scheme_code varchar(80) NOT NULL,
  algorithm_version varchar(80) NOT NULL,
  parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
  score_min numeric(12,4),
  score_max numeric(12,4),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(score_min IS NULL OR score_max IS NULL OR score_max >= score_min),
  UNIQUE(id, model_version_id)
);

CREATE TABLE scoring_bands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scoring_scheme_id uuid NOT NULL REFERENCES scoring_schemes(id) ON DELETE CASCADE,
  band_code varchar(50) NOT NULL,
  title varchar(160) NOT NULL,
  lower_bound numeric(12,4) NOT NULL,
  upper_bound numeric(12,4) NOT NULL,
  display_order integer NOT NULL CHECK(display_order > 0),
  UNIQUE(scoring_scheme_id, band_code),
  CHECK(upper_bound >= lower_bound)
);
CREATE INDEX criteria_version_order_idx ON criteria(model_version_id, display_order);
CREATE INDEX subcriteria_criterion_order_idx ON subcriteria(criterion_id, display_order);
CREATE INDEX guidance_criterion_idx ON guidance_points(criterion_id);

CREATE OR REPLACE FUNCTION prevent_published_model_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_status text;
BEGIN
  IF TG_OP='DELETE' THEN
    SELECT status INTO v_status FROM model_versions WHERE id=OLD.model_version_id FOR UPDATE;
  ELSIF TG_OP='UPDATE' THEN
    SELECT status INTO v_status FROM model_versions WHERE id=OLD.model_version_id FOR UPDATE;
  ELSE
    SELECT status INTO v_status FROM model_versions WHERE id=NEW.model_version_id FOR UPDATE;
  END IF;
  IF v_status IN ('published','retired') THEN
    RAISE EXCEPTION 'Published/retired model version is immutable';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;

CREATE TRIGGER criteria_immutable BEFORE INSERT OR UPDATE OR DELETE ON criteria
FOR EACH ROW EXECUTE FUNCTION prevent_published_model_mutation();
CREATE TRIGGER subcriteria_immutable BEFORE INSERT OR UPDATE OR DELETE ON subcriteria
FOR EACH ROW EXECUTE FUNCTION prevent_published_model_mutation();
CREATE TRIGGER guidance_immutable BEFORE INSERT OR UPDATE OR DELETE ON guidance_points
FOR EACH ROW EXECUTE FUNCTION prevent_published_model_mutation();

INSERT INTO schema_migrations(version, description)
VALUES ('0003','versioned excellence model and scoring scheme') ON CONFLICT DO NOTHING;
COMMIT;
