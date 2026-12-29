-- Series a profile follows, in the same shape as the table entries. "data" holds the title and the day up to which its episodes were seen.
CREATE TABLE follows (
  profile_id uuid NOT NULL REFERENCES profiles ON DELETE CASCADE,
  list       text NOT NULL DEFAULT 'follows' CHECK (list = 'follows'),
  type       text NOT NULL CHECK (type = 'tv'),
  title_id   integer NOT NULL CHECK (title_id > 0),
  data       jsonb NOT NULL,
  saved_at   timestamptz NOT NULL,
  PRIMARY KEY (profile_id, list, type, title_id)
);
