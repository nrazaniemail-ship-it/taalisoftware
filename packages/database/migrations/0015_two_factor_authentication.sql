BEGIN;

SET search_path = taali, public;

-- احراز دو مرحله‌ای (TOTP). راز TOTP رمزگذاری‌شده (AES-256-GCM) ذخیره می‌شود؛
-- کلید فقط در محیط سرور است. کدهای بازیابی فقط به صورت هش SHA-256 نگهداری می‌شوند.
CREATE TABLE user_totp (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  secret_enc text NOT NULL,
  enabled_at timestamptz,
  last_used_step bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_totp_recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash char(64) NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, code_hash)
);
CREATE INDEX user_totp_recovery_codes_user_idx ON user_totp_recovery_codes (user_id) WHERE used_at IS NULL;

-- پس از تأیید رمز عبور، اگر کاربر ۲FA دارد، یک چالش کوتاه‌عمر و یک‌بارمصرف صادر می‌شود.
CREATE TABLE mfa_login_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash char(64) NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mfa_login_challenges_expiry_idx ON mfa_login_challenges (expires_at);

INSERT INTO schema_migrations (version, description)
VALUES ('0015', 'two-factor authentication (TOTP, recovery codes, login challenges)')
ON CONFLICT (version) DO NOTHING;

COMMIT;
