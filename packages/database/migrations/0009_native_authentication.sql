
BEGIN;

SET search_path = taali, public;

-- Native password credentials.
CREATE TABLE user_auth_credentials (
    user_id uuid PRIMARY KEY
        REFERENCES users(id) ON DELETE RESTRICT,

    password_hash varchar(255) NOT NULL,

    must_change_password boolean NOT NULL DEFAULT true,

    temporary_password_expires_at timestamptz,

    password_changed_at timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT user_auth_credentials_argon2id_check
        CHECK (password_hash LIKE '$argon2id$%'),

    CONSTRAINT user_auth_credentials_temporary_password_check
        CHECK (
            (
                must_change_password = true
                AND temporary_password_expires_at IS NOT NULL
            )
            OR
            (
                must_change_password = false
                AND temporary_password_expires_at IS NULL
            )
        )
);

CREATE INDEX user_auth_credentials_temporary_expiry_idx
    ON user_auth_credentials (temporary_password_expires_at)
    WHERE temporary_password_expires_at IS NOT NULL;


-- Server-side sessions. Only token hashes are persisted.
CREATE TABLE auth_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id uuid NOT NULL
        REFERENCES users(id) ON DELETE RESTRICT,

    token_hash varchar(64) NOT NULL,

    family_id uuid NOT NULL,

    session_type varchar(32) NOT NULL DEFAULT 'standard',

    expires_at timestamptz NOT NULL,

    created_at timestamptz NOT NULL DEFAULT now(),

    last_used_at timestamptz,

    revoked_at timestamptz,

    replaced_by_session_id uuid
        REFERENCES auth_sessions(id) ON DELETE SET NULL,

    user_agent text,

    CONSTRAINT auth_sessions_token_hash_check
        CHECK (token_hash ~ '^[0-9a-f]{64}$'),

    CONSTRAINT auth_sessions_type_check
        CHECK (session_type IN ('standard', 'password_change')),

    CONSTRAINT auth_sessions_replacement_check
        CHECK (replaced_by_session_id IS NULL OR replaced_by_session_id <> id),

    CONSTRAINT auth_sessions_expiry_check
        CHECK (expires_at > created_at)
);

CREATE UNIQUE INDEX auth_sessions_token_hash_key
    ON auth_sessions (token_hash);

CREATE INDEX auth_sessions_user_active_idx
    ON auth_sessions (user_id, expires_at)
    WHERE revoked_at IS NULL;

CREATE INDEX auth_sessions_family_idx
    ON auth_sessions (family_id);

CREATE INDEX auth_sessions_expiry_idx
    ON auth_sessions (expires_at);


-- Login throttling. identifier_hash must be HMAC-SHA-256,
-- never a raw email address or IP address.
CREATE TABLE auth_login_throttles (
    identifier_hash varchar(64) PRIMARY KEY,

    failed_attempts integer NOT NULL DEFAULT 0,

    window_started_at timestamptz NOT NULL DEFAULT now(),

    locked_until timestamptz,

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT auth_login_throttles_hash_check
        CHECK (identifier_hash ~ '^[0-9a-f]{64}$'),

    CONSTRAINT auth_login_throttles_attempts_check
        CHECK (failed_attempts >= 0)
);

CREATE INDEX auth_login_throttles_locked_idx
    ON auth_login_throttles (locked_until)
    WHERE locked_until IS NOT NULL;


-- Authentication audit lookup.
CREATE INDEX audit_events_auth_actor_time_idx
    ON audit_events (actor_user_id, occurred_at DESC)
    WHERE event_type LIKE 'auth.%';



INSERT INTO schema_migrations (version, description)
VALUES (
    '0009',
    'native password authentication, sessions and login throttling'
)
ON CONFLICT (version) DO NOTHING;

COMMIT;
