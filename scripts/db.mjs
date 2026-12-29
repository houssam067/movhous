// npm run db:up | db:migrate | db:backup | db:restore | db:down
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { backup, findBackup, isDue, listBackups, query, restoreInto, restoreOver } from "./backup.mjs";
import { migrate } from "./migrate.mjs";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const PASSWORD = at("db/.password");
const ENV = at(".env.development.local");
const PORT = process.env.RIDEAU_DB_PORT ?? "5433";

function docker(...args) {
  const { status, error } = spawnSync("docker", ["compose", ...args], { cwd: at("."), stdio: "inherit" });
  if (error || status) {
    console.error("\nDocker did not answer. Start Docker Desktop, wait until it is ready, and try again.");
    process.exit(1);
  }
}

/** Makes the password once and gives it to the site. Both files are ignored by Git. */
function secrets() {
  if (!existsSync(PASSWORD)) writeFileSync(PASSWORD, randomBytes(32).toString("base64url"), { mode: 0o600 });
  const env = existsSync(ENV) ? readFileSync(ENV, "utf8") : "";
  if (/^DATABASE_URL=/m.test(env)) return;
  const line = `DATABASE_URL=postgres://rideau:${readFileSync(PASSWORD, "utf8").trim()}@127.0.0.1:${PORT}/rideau\n`;
  writeFileSync(ENV, `${env}${env && !env.endsWith("\n") ? "\n" : ""}${line}`, { mode: 0o600 });
}

async function runMigrations() {
  if (!process.env.DATABASE_URL && existsSync(ENV)) process.loadEnvFile(ENV);
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set. Run npm run db:up first.");
  const done = await migrate(process.env.DATABASE_URL);
  console.log(done.length ? `Applied: ${done.join(", ")}` : "The database is up to date.");
}

async function copyNow(options) {
  const { path, size } = await backup(options);
  console.log(`Copy made and read back: ${path} (${Math.ceil(size / 1024)} kB)`);
  return path;
}

/** At most one copy a day comes with db:up. An empty new database has nothing to copy yet. */
async function dailyCopy() {
  if (!isDue(listBackups()) || !query("SELECT to_regclass('users')")) return;
  try {
    await copyNow();
  } catch (error) {
    console.error(`No copy of the database was made: ${error.message}`);
  }
}

const people = (database) => query("SELECT count(*) FROM users", database);

/** db:restore [copy] [--into name]: over the real data after a typed yes, or beside it into a new database. */
async function restore(args) {
  const at = args.indexOf("--into");
  const into = at < 0 ? null : args[at + 1] ?? "";
  const path = findBackup(args.filter((_, i) => at < 0 || (i !== at && i !== at + 1))[0]);
  const about = `${basename(path)}, made ${statSync(path).mtime.toLocaleString()}`;
  if (into !== null) {
    await restoreInto(path, into);
    return console.log(`${about}\nis now in the database ${into}, with ${people(into)} accounts. The real one was not touched.`);
  }
  console.log(`This replaces all accounts and lists of the site (${people()} accounts now) with the copy\n${about}\nWhat is there now is copied first.`);
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  // Without a person at the keyboard the input ends, and that is a no.
  const answer = await Promise.race([ask.question('Type "restore" to go on: '), new Promise((done) => ask.once("close", () => done("")))]);
  ask.close();
  if (answer.trim() !== "restore") return console.log("\nNothing was changed.");
  // Without tidying up, or the copy that was asked for could be the oldest one.
  await copyNow({ prune: false });
  await restoreOver(path);
  await runMigrations();
  console.log(`Restored, with ${people()} accounts.`);
}

const command = process.argv[2];
try {
  if (command === "up") {
    secrets();
    docker("up", "-d", "--wait");
    // Before the migrations, so there is a way back.
    await dailyCopy();
    await runMigrations();
  } else if (command === "migrate") await runMigrations();
  else if (command === "backup") await copyNow();
  else if (command === "restore") await restore(process.argv.slice(3));
  // Stops the container. The data stays in its volume.
  else if (command === "down") docker("down");
  else throw new Error("Use up, migrate, backup, restore or down.");
} catch (error) {
  // The code says enough, and unlike the whole error it cannot hold the address with the password.
  console.error(error.code ? `The database refused (${error.code}): ${error.message}` : error.message);
  process.exit(1);
}
