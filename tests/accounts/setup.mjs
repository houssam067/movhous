import { testDatabase } from "../../scripts/migrate.mjs";

/** Makes the test database. Every test uses an email of its own, and they are all removed at the end. */
export default async function setup() {
  const url = await testDatabase(process.env.DATABASE_URL);
  if (new URL(url).pathname !== "/rideau_test") throw new Error("Not the test database.");
  const empty = async () => {
    const { default: pg } = await import("pg");
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    await client.query("TRUNCATE users, attempts CASCADE");
    await client.end();
  };
  await empty();
  return empty;
}
