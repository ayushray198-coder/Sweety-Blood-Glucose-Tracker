CREATE TABLE IF NOT EXISTS pending_signups (
  email VARCHAR(320) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  password_hash TEXT NOT NULL,
  otp_hash CHAR(64) NOT NULL,
  failed_attempts SMALLINT NOT NULL DEFAULT 0 CHECK (failed_attempts BETWEEN 0 AND 10),
  expires_at TIMESTAMPTZ NOT NULL,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS pending_signups_expires_at_idx
  ON pending_signups (expires_at);
