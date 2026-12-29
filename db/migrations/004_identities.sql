-- Logging in with Google (and later Apple): which person there belongs to which account here.
-- "subject" is the number the provider gives a person. It stays the same when their email address changes.
CREATE TABLE identities (
  provider   text NOT NULL CHECK (provider IN ('google', 'apple')),
  subject    text NOT NULL CHECK (length(subject) BETWEEN 1 AND 255),
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, subject)
);
CREATE INDEX identities_user ON identities (user_id);

-- An account made that way has no password, until its owner chooses one through "Forgot password?".
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
