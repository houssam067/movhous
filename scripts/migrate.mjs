import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const FOLDER = new URL("../db/migrations/", import.meta.url);
/** Any fixed number: two runs at the same time wait for each other. */
const LOCK = 72_616_401;

/** Runs the files of db/migrations that this database has not had yet, in order, each as a whole or not at all. */
export async function migrate(connectionString) {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  await client.connect();
  const done = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK]);
    await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
    const { rows } = await client.query("SELECT name FROM schema_migrations");
    const had = new Set(rows.map((row) => row.name));
    for (const name of (await readdir(FOLDER)).filter((file) => file.endsWith(".sql")).sort()) {
      if (had.has(name)) continue;
      const sql = await readFile(new URL(name, FOLDER), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
      done.push(name);
    }
  } finally {
    await client.end();
  }
  return done;
}

/** The separate database of the tests, on the same server. It is made when it is missing. */
export async function testDatabase(connectionString) {
  const url = new URL(connectionString);
  url.pathname = "/rideau_test";
  // From the server's own database, since the one of the tests may not be there yet.
  const server = new URL(url);
  server.pathname = "/postgres";
  const client = new pg.Client({ connectionString: server.href, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = 'rideau_test'");
    if (!rowCount) await client.query("CREATE DATABASE rideau_test");
  } finally {
    await client.end();
  }
  await migrate(url.href);
  return url.href;
}
