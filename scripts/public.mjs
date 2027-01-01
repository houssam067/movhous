// npm run db:public: gives the public site its database, in one go.
// Asks for the owner's address of the hosted database, adds the missing tables, makes the limited user of db/site-role.sql,
// and stores that user's address at Vercel. Nothing secret is shown or written to a file.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import pg from "pg";
import { migrate } from "./migrate.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ROLE = "movhous_site";

/** The owner's address as people copy it: with quotes, as a psql command, or for the pool, which refuses the site's time limit. */
export function ownerAddress(text) {
  const found = text.match(/postgres(?:ql)?:\/\/[^\s'"]+/)?.[0];
  if (!found || !URL.canParse(found)) return null;
  const url = new URL(found);
  if (!url.username || !url.password || url.password.includes("*")) return null;
  url.hostname = url.hostname.replace("-pooler.", ".");
  return url.href;
}

/** Makes the limited user, or gives it a new password when it is there already. Returns its address. */
export async function makeSiteUser(owner) {
  // Letters, digits, "-" and "_" only, so it needs no quoting in the statement or in the address.
  const password = `Mv7-${randomBytes(32).toString("base64url")}`;
  const sql = readFileSync(new URL("../db/site-role.sql", import.meta.url), "utf8");
  const create = sql.match(/^CREATE ROLE .*;$/m)[0];
  const client = new pg.Client({ connectionString: owner, connectionTimeoutMillis: 15000 });
  await client.connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [ROLE]);
    const first = rowCount ? `ALTER ROLE ${ROLE} PASSWORD '${password}';` : create.replace("PUT-A-LONG-PASSWORD-HERE", password);
    await client.query(sql.replace(create, () => first));
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
  const url = new URL(owner);
  url.username = ROLE;
  url.password = password;
  return url.href;
}

/** The limited user can keep an account, and cannot change the tables. Leaves nothing behind. */
export async function checkSiteUser(address) {
  const client = new pg.Client({ connectionString: address, connectionTimeoutMillis: 15000, statement_timeout: 5000 });
  await client.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("INSERT INTO users (email, password_hash) VALUES ('check@movhous.invalid', 'x') RETURNING id");
    await client.query("INSERT INTO attempts (key) VALUES ('\\x00')");
    await client.query("DELETE FROM users WHERE id = $1", [rows[0].id]);
    await client.query("ROLLBACK");
    const refused = await client.query("DROP TABLE users").then(() => false, () => true);
    if (!refused) throw new Error("The limited user can change tables.");
  } finally {
    await client.end();
  }
}

/** The value goes in through the input of the command, where no list of programs shows it. */
export function toVercel(name, value) {
  const { status, error } = spawnSync(`npx --yes vercel env add ${name} --environment production --force --sensitive --yes`, { cwd: ROOT, input: value, stdio: ["pipe", "ignore", "pipe"], shell: true });
  if (error || status) throw new Error(`Vercel did not take ${name}. Run "npx vercel login", then this command again.`);
}

/** Asks a question. What is typed after a secret one is not shown. */
export function ask(question, secret) {
  const quiet = new Writable({ write: (chunk, _, done) => done() });
  const input = createInterface({ input: process.stdin, output: secret ? quiet : process.stdout, terminal: process.stdin.isTTY });
  if (secret) process.stdout.write(question);
  return new Promise((resolve) => {
    let answer = "";
    input.once("close", () => resolve(answer));
    input.question(secret ? "" : question, (text) => {
      answer = text.trim();
      if (secret) process.stdout.write("\n");
      input.close();
    });
  });
}

/** An error may repeat the address, so the password in it is taken out. */
export const safe = (error) => String(error?.message || error?.code || error).replace(/:\/\/[^@\s]*@/g, "://…@");

async function run() {
  console.log("At Neon, press Connect, show the password, and copy the address of the owner.\n");
  const owner = ownerAddress(await ask("Paste it here and press Enter (it stays hidden): ", true));
  if (!owner) throw new Error("That is not a complete address. It starts with postgresql:// and holds the real password, not stars.");
  const host = new URL(owner).hostname;
  const done = await migrate(owner);
  console.log(`1/4 Tables at ${host}: ${done.length ? `added ${done.join(", ")}` : "all there already"}`);
  const site = await makeSiteUser(owner);
  console.log(`2/4 Limited user ${ROLE}: ready`);
  await checkSiteUser(site);
  console.log("3/4 It can save accounts, and cannot change the tables");
  toVercel("DATABASE_URL", site);
  console.log("4/4 DATABASE_URL is stored at Vercel, for the public site\n");
  const contact = await ask("Email address that visitors see on the privacy page (Enter to skip): ");
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
    toVercel("PRIVACY_CONTACT", contact);
    console.log("PRIVACY_CONTACT is stored at Vercel.");
  } else console.log(contact ? "That is not an email address, so none was stored." : "No contact address was stored.");
  console.log("\nDone. The public site uses this from its next publication, which is your next push to GitHub.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch((error) => {
    console.error(`\nStopped: ${safe(error)}`);
    process.exitCode = 1;
  });
}
