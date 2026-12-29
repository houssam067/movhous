import "server-only";
import { Pool, type PoolClient } from "pg";

// Kept across reloads while developing, or each one would open new connections.
const shared = globalThis as typeof globalThis & { rideauPool?: { url: string; pool: Pool } };

/** The connections to the accounts' database. Throws when none is configured. */
export function db(): Pool {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL is not set");
  if (shared.rideauPool?.url !== url) {
    const pool = new Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 3000, statement_timeout: 5000 });
    // A connection that breaks while idle is replaced by itself. Without a listener it would end the process.
    pool.on("error", () => {});
    shared.rideauPool = { url, pool };
  }
  return shared.rideauPool.pool;
}

export async function transaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  let broken: Error | undefined;
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch((e: Error) => { broken = e; });
    throw error;
  } finally {
    client.release(broken);
  }
}
