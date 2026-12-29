// Copies of the accounts' database, made and read back by the tools inside its container.
import { spawn, spawnSync } from "node:child_process";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, isAbsolute, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const NAME = /^movhous-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.dump$/;
const KEPT = 14;
export const DAY_MS = 86_400_000;

/** Outside the project, because the copies hold account data and the project may be in a folder that is sent to a cloud. */
export function backupFolder(env = process.env) {
  if (env.RIDEAU_BACKUP_DIR) return resolve(env.RIDEAU_BACKUP_DIR);
  return env.LOCALAPPDATA ? join(env.LOCALAPPDATA, "MOVhous", "backups") : join(homedir(), ".local", "share", "movhous", "backups");
}

/** The newest first. Files with another name are none of our business. */
export const listBackups = (folder = backupFolder()) => (existsSync(folder) ? readdirSync(folder).filter((name) => NAME.test(name)).sort().reverse() : []);
export const tooMany = (names, kept = KEPT) => [...names].sort().reverse().slice(kept);
export const isDue = (names, now = Date.now()) => !names.length || now - timeOf([...names].sort().at(-1)) > DAY_MS;
export const timeOf = (name) => Date.parse(name.slice(8, -5).replace(/T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z/, "T$1:$2:$3.$4Z"));
const nameFor = (date) => `movhous-${date.toISOString().replace(/[:.]/g, "-")}.dump`;

const inside = (...command) => ["compose", "exec", "-T", "db", ...command];

/** Runs a tool in the container, with a file as its input or output. */
async function tool(command, { from, to } = {}) {
  const child = spawn("docker", inside(...command), { cwd: ROOT, stdio: [from ? "pipe" : "ignore", to ? "pipe" : "ignore", "pipe"] });
  let trouble = "";
  child.stderr.on("data", (part) => { trouble = (trouble + part).slice(-2000); });
  const ended = new Promise((done, fail) => { child.on("error", fail); child.on("close", done); });
  // When the tool stops early, its own message says more than the broken pipe does.
  const [code] = await Promise.all([
    ended,
    from && pipeline(createReadStream(from), child.stdin).catch(() => {}),
    to && pipeline(child.stdout, createWriteStream(to, { mode: 0o600 })),
  ]);
  if (code) throw new Error(`${command[0]} failed: ${trouble.trim()}`);
}

export function query(sql, database = "rideau") {
  const { status, stdout, stderr } = spawnSync("docker", inside("psql", "-U", "rideau", "-d", database, "-v", "ON_ERROR_STOP=1", "-tAc", sql), { cwd: ROOT, encoding: "utf8" });
  if (status) throw new Error(stderr?.trim() || "Docker did not answer. Run npm run db:up first.");
  return stdout.trim();
}

/** Reads a whole copy, down to its last row, without writing it anywhere. */
export const checkBackup = (path) => tool(["sh", "-c", "pg_restore -f /dev/null"], { from: path });

/** Makes a copy, reads it back, and only then lets the oldest go. */
export async function backup({ prune = true, folder = backupFolder(), database = "rideau" } = {}) {
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const path = join(folder, nameFor(new Date()));
  const unfinished = `${path}.part`;
  try {
    await tool(["pg_dump", "-U", "rideau", "-d", database, "-Fc"], { to: unfinished });
    await checkBackup(unfinished);
    renameSync(unfinished, path);
  } catch (error) {
    rmSync(unfinished, { force: true });
    throw error;
  }
  if (prune) for (const old of tooMany(listBackups(folder))) rmSync(join(folder, old));
  return { path, size: statSync(path).size };
}

/** The copy that is meant: the newest, the name of one, or a path. */
export function findBackup(asked, folder = backupFolder()) {
  const name = asked ?? listBackups(folder)[0];
  if (!name) throw new Error(`There is no copy in ${folder}.`);
  const path = isAbsolute(name) || existsSync(resolve(name)) ? resolve(name) : join(folder, basename(name));
  if (!existsSync(path)) throw new Error(`There is no copy at ${path}.`);
  return path;
}

/** Puts a copy into a new database of its own, next to the real one. */
export async function restoreInto(path, database) {
  if (!/^[a-z][a-z0-9_]{0,40}$/.test(database) || database === "rideau" || database === "postgres") throw new Error("Choose another name: small letters, digits and _.");
  await checkBackup(path);
  query(`CREATE DATABASE ${database}`, "postgres");
  await tool(["pg_restore", "-U", "rideau", "-d", database, "--no-owner", "--exit-on-error", "--single-transaction"], { from: path });
}

/**
 * Replaces the real data with a copy, all of it or nothing. The tables are emptied of everything first, also of
 * those that are newer than the copy; the migrations bring those back.
 */
export async function restoreOver(path, database = "rideau") {
  await checkBackup(path);
  // One transaction for both steps: if the copy fails halfway, the data that was there is still there.
  await tool(["sh", "-c", `set -o pipefail; { echo 'BEGIN; DROP SCHEMA public CASCADE; CREATE SCHEMA public;'; pg_restore --no-owner -f - | grep -v '^CREATE SCHEMA public;$' && echo 'COMMIT;'; } | psql -U rideau -d ${database} -q -v ON_ERROR_STOP=1 -o /dev/null`], { from: path });
}
