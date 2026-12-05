-- Find Help goes worldwide: each listing remembers its country (for phone numbers and local rules)
-- and its time zone (so "Open now" is right wherever the viewer is).
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT '';
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS tz TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS businesses_country ON businesses (country) WHERE status = 'active';
