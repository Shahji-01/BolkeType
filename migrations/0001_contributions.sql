CREATE TABLE IF NOT EXISTS contributions (
  reference TEXT PRIMARY KEY CHECK(length(reference) = 64),
  amount INTEGER CHECK(amount > 0),
  expires INTEGER,
  blocked INTEGER NOT NULL DEFAULT 0 CHECK(blocked IN (0,1)),
  alias TEXT CHECK(length(alias) BETWEEN 1 AND 48),
  since INTEGER,
  CHECK ((alias IS NULL) = (since IS NULL)),
  CHECK (blocked = 0 OR (alias IS NULL AND amount IS NULL AND expires IS NULL))
) STRICT;
CREATE INDEX IF NOT EXISTS public_wall ON contributions(since DESC, alias) WHERE alias IS NOT NULL;
CREATE INDEX IF NOT EXISTS retention ON contributions(expires) WHERE expires IS NOT NULL;
