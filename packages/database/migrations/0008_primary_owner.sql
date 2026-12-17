BEGIN;
SET search_path = taali, public;

-- A single protected owner identity, separate from organization memberships.
CREATE TABLE platform_owner (
  singleton smallint PRIMARY KEY DEFAULT 1 CHECK (singleton = 1),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION prevent_primary_owner_account_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM taali.platform_owner WHERE user_id = OLD.id) THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Primary owner account cannot be deleted';
    END IF;
    IF NEW.status IS DISTINCT FROM 'active'
       OR NEW.username IS DISTINCT FROM OLD.username
       OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Primary owner identity and active status are protected';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER users_protect_primary_owner
BEFORE UPDATE OR DELETE ON users
FOR EACH ROW EXECUTE FUNCTION prevent_primary_owner_account_mutation();

CREATE OR REPLACE FUNCTION prevent_primary_owner_registry_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Primary owner registry cannot be updated or deleted';
END;
$$;

CREATE TRIGGER platform_owner_registry_immutable
BEFORE UPDATE OR DELETE ON platform_owner
FOR EACH ROW EXECUTE FUNCTION prevent_primary_owner_registry_mutation();

CREATE OR REPLACE FUNCTION prevent_primary_owner_role_revocation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM taali.platform_owner po
    JOIN taali.roles r ON r.code = 'nejat_admin'
    WHERE po.user_id = OLD.user_id AND r.id = OLD.role_id
  ) AND OLD.scope_type = 'center' AND OLD.scope_id IS NULL THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Primary Owner platform role cannot be deleted';
    END IF;
    IF NEW.revoked_at IS NOT NULL
       OR NEW.role_id IS DISTINCT FROM OLD.role_id
       OR NEW.scope_type IS DISTINCT FROM OLD.scope_type
       OR NEW.scope_id IS DISTINCT FROM OLD.scope_id THEN
      RAISE EXCEPTION 'Primary Owner platform role cannot be revoked or reassigned';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER platform_role_protect_primary_owner
BEFORE UPDATE OR DELETE ON platform_role_assignments
FOR EACH ROW EXECUTE FUNCTION prevent_primary_owner_role_revocation();

INSERT INTO schema_migrations(version, description)
VALUES ('0008','protected primary owner registry and recovery guard')
ON CONFLICT DO NOTHING;
COMMIT;
