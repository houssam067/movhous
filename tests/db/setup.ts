import { existsSync } from "node:fs";
import pg from "pg";
import { testDatabase } from "../../scripts/migrate.mjs";

/** Makes the test database, empties it, and points the tests at it. The real one is never written to. */
export default async function setup() {
  if (!process.env.DATABASE_URL && existsSync(".env.development.local")) process.loadEnvFile(".env.development.local");
  if (!process.env.DATABASE_URL) throw new Error("Run npm run db:up first.");
  const url = await testDatabase(process.env.DATABASE_URL);
  if (new URL(url).pathname !== "/rideau_test") throw new Error("Not the test database.");
  process.env.DATABASE_URL = url;
  const empty = async () => {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    await client.query("TRUNCATE users, attempts CASCADE");
    await client.end();
  };
  await empty();
  return empty;
}
