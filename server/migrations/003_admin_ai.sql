-- Admin panel: roles, bans, verified listings, editable app settings, AI provider keys, audit log.
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';
ALTER TABLE users ADD COLUMN IF NOT EXISTS banned BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_keys (
  id          BIGSERIAL PRIMARY KEY,
  provider    TEXT NOT NULL,
  label       TEXT NOT NULL DEFAULT '',
  model       TEXT NOT NULL,
  base_url    TEXT,
  key_enc     TEXT NOT NULL,
  key_last4   TEXT NOT NULL DEFAULT '',
  enabled     BOOLEAN NOT NULL DEFAULT true,
  priority    INTEGER NOT NULL DEFAULT 100,
  uses        INTEGER NOT NULL DEFAULT 0,
  last_used   TIMESTAMPTZ,
  last_error  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id          BIGSERIAL PRIMARY KEY,
  admin_id    BIGINT,
  action      TEXT NOT NULL,
  detail      JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_log_time ON audit_log (created_at DESC);
