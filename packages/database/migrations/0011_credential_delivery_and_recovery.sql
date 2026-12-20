BEGIN;

SET search_path = taali, public;

-- Password recovery tokens. Only the SHA-256 hash of a >=256-bit random token
-- is stored; the raw token exists only in the e-mailed link.
CREATE TABLE password_reset_tokens (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    token_hash char(64) NOT NULL,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT password_reset_tokens_hash_check CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    CONSTRAINT password_reset_tokens_expiry_check CHECK (expires_at > created_at)
);
CREATE UNIQUE INDEX password_reset_tokens_token_hash_key
    ON password_reset_tokens (token_hash);
CREATE INDEX password_reset_tokens_user_idx
    ON password_reset_tokens (user_id, created_at DESC);
CREATE UNIQUE INDEX password_reset_tokens_one_open_per_user_uq
    ON password_reset_tokens (user_id)
    WHERE consumed_at IS NULL;

-- Delivery log for security e-mails. It never contains passwords or tokens.
CREATE TABLE email_outbox (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    to_email varchar(320) NOT NULL,
    kind varchar(32) NOT NULL
        CHECK (kind IN ('credentials', 'password_reset')),
    status varchar(16) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'sent', 'failed')),
    attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    last_error varchar(200),
    created_by uuid REFERENCES users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    sent_at timestamptz
);
CREATE INDEX email_outbox_user_time_idx
    ON email_outbox (user_id, created_at DESC);
CREATE INDEX email_outbox_status_idx
    ON email_outbox (status, created_at)
    WHERE status <> 'sent';

INSERT INTO schema_migrations (version, description)
VALUES ('0011', 'credential e-mail delivery log and password recovery tokens')
ON CONFLICT (version) DO NOTHING;

COMMIT;
