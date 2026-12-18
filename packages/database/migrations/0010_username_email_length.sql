BEGIN;

SET search_path = taali, public;

ALTER TABLE users
    ALTER COLUMN username TYPE varchar(320);

INSERT INTO schema_migrations (version, description)
VALUES (
    '0010',
    'increase username length to support email addresses'
)
ON CONFLICT (version) DO NOTHING;

COMMIT;
