import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { backup, checkBackup, listBackups, query, restoreInto, restoreOver } from "../../scripts/backup.mjs";

/** The copies come from the test database and go into a database made for this test. The real one is never read or written. */
const CHECK = `rideau_check_${process.pid}`;
const TEST = "rideau_test";
const folder = mkdtempSync(join(tmpdir(), "movhous-copies-"));
const drop = () => query(`DROP DATABASE IF EXISTS ${CHECK}`, "postgres");
const emails = (database: string) => query("SELECT string_agg(email, ',' ORDER BY email) FROM users", database);
const add = (email: string, database: string) => query(`INSERT INTO users (email, password_hash) VALUES ('${email}', 'none')`, database);

beforeAll(() => { drop(); query("TRUNCATE users, attempts CASCADE", TEST); });
afterAll(() => { drop(); query("TRUNCATE users, attempts CASCADE", TEST); rmSync(folder, { recursive: true, force: true }); });

it("makes a copy that can be read, put into a new database, and put over changed data", async () => {
  add("é.ada@example.com", TEST);
  const { path, size } = await backup({ folder, database: TEST });
  expect(size).toBeGreaterThan(1000);
  expect(listBackups(folder)).toHaveLength(1);
  await restoreInto(path, CHECK);
  expect(emails(CHECK)).toBe("é.ada@example.com");
  expect(query("SELECT count(*) FROM schema_migrations", CHECK)).toBe(query("SELECT count(*) FROM schema_migrations", TEST));

  add("later@example.com", CHECK);
  query("CREATE TABLE newer_than_the_copy (id int)", CHECK);
  await restoreOver(path, CHECK);
  expect(emails(CHECK)).toBe("é.ada@example.com");
  expect(query("SELECT to_regclass('newer_than_the_copy')", CHECK)).toBe("");
  // A copy of a restored database restores too.
  const again = await backup({ folder, database: CHECK });
  await restoreOver(again.path, CHECK);
  expect(emails(CHECK)).toBe("é.ada@example.com");
  await expect(restoreInto(path, CHECK)).rejects.toThrow(/already exists/);
}, 60_000);

it("refuses a damaged copy and leaves the data alone", async () => {
  const whole = readFileSync(join(folder, listBackups(folder).at(-1)!));
  for (const [name, bytes] of [["half", whole.subarray(0, whole.length / 2)], ["none", Buffer.alloc(0)], ["words", Buffer.from("not a copy")]] as const) {
    const path = join(folder, name);
    writeFileSync(path, bytes);
    await expect(checkBackup(path)).rejects.toThrow();
    await expect(restoreOver(path, CHECK)).rejects.toThrow();
  }
  expect(emails(CHECK)).toBe("é.ada@example.com");
}, 60_000);

it("never takes the name of the real database for a new one", async () => {
  for (const name of ["rideau", "postgres", "x; DROP", ""]) await expect(restoreInto("unused", name)).rejects.toThrow(/another name/);
});
