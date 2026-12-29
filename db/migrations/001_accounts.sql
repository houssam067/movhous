-- Accounts, their sessions and profiles, and what each profile saved.

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email ON users (lower(email));

-- Only the SHA-256 of a session's token is kept, so this table cannot be used to log in.
CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY CHECK (length(token_hash) = 32),
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);
CREATE INDEX sessions_expiry ON sessions (expires_at);

CREATE TABLE profiles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  name       text NOT NULL CHECK (length(name) BETWEEN 1 AND 20),
  avatar     text NOT NULL CHECK (length(avatar) BETWEEN 1 AND 20),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX profiles_user ON profiles (user_id, created_at);

-- One row per title in a list. "trailer" and "watching" hold the place reached in a trailer, film or series.
CREATE TABLE entries (
  profile_id uuid NOT NULL REFERENCES profiles ON DELETE CASCADE,
  list       text NOT NULL CHECK (list IN ('favorites', 'watchlist', 'history', 'trailer', 'watching')),
  type       text NOT NULL CHECK (type IN ('movie', 'tv')),
  title_id   integer NOT NULL CHECK (title_id > 0),
  data       jsonb NOT NULL,
  saved_at   timestamptz NOT NULL,
  PRIMARY KEY (profile_id, list, type, title_id)
);

-- Counts attempts for the limits. The key is a hash of the email or address. Rows go after a day.
CREATE TABLE attempts (
  id  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key bytea NOT NULL,
  at  timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX attempts_key ON attempts (key, at);
CREATE INDEX attempts_at ON attempts (at);
