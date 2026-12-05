-- Problem requests (people post a problem, nearby pros reply), "Available now", featured listings,
-- and AI keys that can read photos.
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS available_until TIMESTAMPTZ;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE ai_keys ADD COLUMN IF NOT EXISTS vision BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS requests (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category    TEXT NOT NULL,
  title       TEXT NOT NULL,
  details     TEXT NOT NULL DEFAULT '',
  photos      TEXT[] NOT NULL DEFAULT '{}',
  lat         DOUBLE PRECISION NOT NULL,
  lng         DOUBLE PRECISION NOT NULL,
  area        TEXT NOT NULL DEFAULT '',
  country     TEXT NOT NULL DEFAULT '',
  urgency     TEXT NOT NULL DEFAULT 'normal' CHECK (urgency IN ('emergency', 'soon', 'normal')),
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'hidden')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL DEFAULT now() + interval '7 days'
);
CREATE INDEX IF NOT EXISTS requests_open ON requests (category, lat, lng) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS requests_user ON requests (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS request_replies (
  id           BIGSERIAL PRIMARY KEY,
  request_id   BIGINT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  business_id  BIGINT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message      TEXT NOT NULL,
  price        TEXT NOT NULL DEFAULT '',
  seen         BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (request_id, business_id)
);
CREATE INDEX IF NOT EXISTS replies_request ON request_replies (request_id);
