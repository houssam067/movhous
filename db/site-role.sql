-- The site needs to read and write rows, and nothing else. Run this once in the SQL editor of the public database,
-- as its owner, after the migrations. Put a long password of your own in the first line, and do not save it in this file.
-- DATABASE_URL on the public site then uses this user. Migrations still run as the owner.
CREATE ROLE movhous_site LOGIN PASSWORD 'PUT-A-LONG-PASSWORD-HERE' NOSUPERUSER NOCREATEDB NOCREATEROLE;

GRANT USAGE ON SCHEMA public TO movhous_site;
GRANT SELECT, INSERT, UPDATE, DELETE ON users, sessions, profiles, entries, follows, attempts, password_resets, identities TO movhous_site;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO movhous_site;

-- Tables of later migrations too.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO movhous_site;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO movhous_site;
