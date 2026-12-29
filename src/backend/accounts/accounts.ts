import "server-only";
import type { Pool, PoolClient } from "pg";
import { cleanEmail, isPassword, PASSWORD_MAX, type Account } from "@/shared/lib/account";
import { cleanName, isAvatar, PROFILE_LIMIT, type AvatarId, type Profile } from "@/shared/lib/profiles";
import { cleanText, ENTRY_LIMITS, parseEntries, parseKey, type Entry, type EntryKey } from "@/shared/lib/sync";
import { db, transaction } from "@/backend/db/pool";
import { AccountError } from "./errors";
import { confirmWorked, limitConfirm, limitLogin, limitSignup, loginWorked } from "./limits";
import { hashPassword, verifyPassword } from "./password";
import { startSession, type User } from "./session";

type Db = Pool | PoolClient;
const UNKNOWN_TABLE = "42P01";
export const UNIQUE_VIOLATION = "23505";
const isId = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);

/** False without a database, or without the newest of its tables. */
export async function accountsReady(): Promise<boolean> {
  try {
    const { rows } = await db().query<{ ready: boolean }>("SELECT to_regclass('password_resets') IS NOT NULL AS ready");
    return rows[0].ready;
  } catch {
    return false;
  }
}

export const profilesOf = async (on: Db, userId: string) => (await on.query<Profile>("SELECT id, name, avatar FROM profiles WHERE user_id = $1 ORDER BY created_at, id", [userId])).rows;
export const accountOf = async (user: User): Promise<Account> => ({ ...user, profiles: await profilesOf(db(), user.id) });

function profileInput(name: unknown, avatar: unknown): { name: string; avatar: AvatarId } {
  const clean = cleanName(cleanText(name, 200));
  if (!clean) throw new AccountError("name");
  if (!isAvatar(avatar)) throw new AccountError("bad-request");
  return { name: clean, avatar };
}

export async function signUp(body: Record<string, unknown>, address: string): Promise<{ account: Account; cookie: string }> {
  const email = cleanEmail(body.email);
  if (!email) throw new AccountError("email");
  if (!isPassword(body.password)) throw new AccountError("password");
  const profile = profileInput(body.name, body.avatar);
  await limitSignup(address);
  // Made before looking whether the email is taken, so the time does not tell.
  const hash = await hashPassword(body.password);
  try {
    return await transaction(async (client) => {
      const user = (await client.query<User>("INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email", [email, hash])).rows[0];
      await client.query("INSERT INTO profiles (user_id, name, avatar) VALUES ($1, $2, $3)", [user.id, profile.name, profile.avatar]);
      const cookie = await startSession(client, user.id);
      return { account: { ...user, profiles: await profilesOf(client, user.id) }, cookie };
    });
  } catch (error) {
    if ((error as { code?: string }).code === UNIQUE_VIOLATION) throw new AccountError("taken");
    throw error;
  }
}

/** The same answer after about the same time, whether the email or the password is wrong. */
export async function logIn(body: Record<string, unknown>, address: string): Promise<{ account: Account; cookie: string }> {
  const email = cleanEmail(body.email);
  if (!email) throw new AccountError("email");
  if (typeof body.password !== "string" || !body.password || body.password.length > PASSWORD_MAX) throw new AccountError("wrong");
  await limitLogin(email, address);
  const { rows } = await db().query<User & { password_hash: string | null }>("SELECT id, email, password_hash FROM users WHERE lower(email) = $1", [email]);
  if (!(await verifyPassword(body.password, rows[0]?.password_hash ?? undefined))) throw new AccountError("wrong");
  await loginWorked(email);
  const user = { id: rows[0].id, email: rows[0].email };
  return { account: await accountOf(user), cookie: await startSession(db(), user.id) };
}

/** Someone who only ever came in with Google has none. */
export async function hasPassword(user: User): Promise<boolean> {
  return (await db().query("SELECT 1 FROM users WHERE id = $1 AND password_hash IS NOT NULL", [user.id])).rowCount === 1;
}

async function confirm(user: User, password: unknown) {
  if (typeof password !== "string" || !password || password.length > PASSWORD_MAX) throw new AccountError("wrong");
  await limitConfirm(user.id);
  const { rows } = await db().query<{ password_hash: string | null }>("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  if (!(await verifyPassword(password, rows[0]?.password_hash ?? undefined))) throw new AccountError("wrong");
  await confirmWorked(user.id);
}

/** Ends every session, and starts a new one for the browser that asked. */
export async function changePassword(user: User, body: Record<string, unknown>): Promise<string> {
  if (!isPassword(body.password)) throw new AccountError("password");
  await confirm(user, body.current);
  const hash = await hashPassword(body.password);
  return transaction(async (client) => {
    await client.query("UPDATE users SET password_hash = $2 WHERE id = $1", [user.id, hash]);
    await client.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
    await client.query("DELETE FROM password_resets WHERE user_id = $1", [user.id]);
    return startSession(client, user.id);
  });
}

/** Everything that belongs to the account goes with it. Without a password, the email address is typed instead. */
export async function deleteAccount(user: User, body: Record<string, unknown>) {
  if (await hasPassword(user)) await confirm(user, body.password);
  else if (cleanEmail(body.email) !== user.email) throw new AccountError("wrong");
  await db().query("DELETE FROM users WHERE id = $1", [user.id]);
}

export async function exportAccount(user: User) {
  const { rows: [{ created_at }] } = await db().query<{ created_at: Date }>("SELECT created_at FROM users WHERE id = $1", [user.id]);
  // A database that has not had migration 004 yet knows no other logins.
  const logins = await db().query<{ provider: string; subject: string }>("SELECT provider, subject FROM identities WHERE user_id = $1", [user.id]).then(({ rows }) => rows, (error: { code?: string }) => {
    if (error.code === UNKNOWN_TABLE) return [];
    throw error;
  });
  const profiles = await profilesOf(db(), user.id);
  return {
    email: user.email,
    logins,
    createdAt: created_at.toISOString(),
    profiles: await Promise.all(profiles.map(async ({ id, name, avatar }) => {
      const entries = await entriesOf(db(), id);
      return { name, avatar, ...Object.fromEntries(Object.keys(ENTRY_LIMITS).map((list) => [list, entries.filter((e) => e.list === list).map((e) => e.data)])) };
    })),
  };
}

/** One change of an account's profiles at a time, so that two at once cannot pass the limits together. */
const lockUser = (client: PoolClient, user: User) => client.query("SELECT 1 FROM users WHERE id = $1 FOR UPDATE", [user.id]);

export async function addAccountProfile(user: User, body: Record<string, unknown>): Promise<Profile> {
  const { name, avatar } = profileInput(body.name, body.avatar);
  return transaction(async (client) => {
    await lockUser(client, user);
    if ((await profilesOf(client, user.id)).length >= PROFILE_LIMIT) throw new AccountError("full");
    return (await client.query<Profile>("INSERT INTO profiles (user_id, name, avatar) VALUES ($1, $2, $3) RETURNING id, name, avatar", [user.id, name, avatar])).rows[0];
  });
}

export async function changeAccountAvatar(user: User, id: string, body: Record<string, unknown>): Promise<Profile> {
  if (!isAvatar(body.avatar)) throw new AccountError("bad-request");
  if (!isId(id)) throw new AccountError("missing");
  const { rows } = await db().query<Profile>("UPDATE profiles SET avatar = $3 WHERE id = $1 AND user_id = $2 RETURNING id, name, avatar", [id, user.id, body.avatar]);
  if (!rows[0]) throw new AccountError("missing");
  return rows[0];
}

export async function removeAccountProfile(user: User, id: string) {
  await transaction(async (client) => {
    await lockUser(client, user);
    const profiles = await profilesOf(client, user.id);
    if (!profiles.some((p) => p.id === id)) throw new AccountError("missing");
    if (profiles.length === 1) throw new AccountError("last");
    await client.query("DELETE FROM profiles WHERE id = $1 AND user_id = $2", [id, user.id]);
  });
}

const fromFuture = (e: Entry, now: number): Entry =>
  ({ ...e, savedAt: now, data: "title" in e.data && typeof e.data.title === "object" ? { ...e.data, title: { ...e.data.title, savedAt: now } } : { ...e.data, savedAt: now } }) as Entry;

/** Follows came later and have a table of their own, with the same columns. */
const TABLES = ["entries", "follows"] as const;
type Table = (typeof TABLES)[number];
const tableOf = (list: Entry["list"]): Table => (list === "follows" ? "follows" : "entries");

const entriesOf = async (on: Db, profileId: string): Promise<Entry[]> =>
  parseEntries((await on.query("SELECT list, data FROM (SELECT * FROM entries UNION ALL SELECT * FROM follows) e WHERE profile_id = $1 ORDER BY saved_at DESC", [profileId])).rows);

/**
 * Writes the changes of one browser and gives back what the profile holds now, which includes those of other browsers.
 * With `keep`, titles that are already there stay as they are.
 */
export async function syncProfile(user: User, id: string, body: Record<string, unknown>): Promise<Entry[]> {
  if (!isId(id)) throw new AccountError("missing");
  // A clock that runs ahead must not keep a title on top for ever.
  const now = Date.now();
  const put = parseEntries(body.put).map((e) => (e.savedAt <= now ? e : fromFuture(e, now)));
  const drop = (Array.isArray(body.drop) ? body.drop : []).map(parseKey).filter((k): k is EntryKey => k !== null);
  return transaction(async (client) => {
    const { rowCount } = await client.query("SELECT 1 FROM profiles WHERE id = $1 AND user_id = $2 FOR UPDATE", [id, user.id]);
    if (!rowCount) throw new AccountError("missing");
    for (const table of TABLES) await change(client, table, id, put.filter((e) => tableOf(e.list) === table), drop.filter((d) => tableOf(d.list) === table), body.keep === true);
    return entriesOf(client, id);
  });
}

async function change(client: PoolClient, table: Table, id: string, put: Entry[], drop: EntryKey[], keep: boolean) {
  if (drop.length) {
    await client.query(
      `DELETE FROM ${table} e USING unnest($2::text[], $3::text[], $4::int[]) AS d(list, type, title_id) WHERE e.profile_id = $1 AND e.list = d.list AND e.type = d.type AND e.title_id = d.title_id`,
      [id, drop.map((d) => d.list), drop.map((d) => d.type), drop.map((d) => d.id)],
    );
  }
  if (put.length) {
    const rows = put.map((e) => ({ list: e.list, type: e.type, title_id: e.id, data: e.data, saved_at: new Date(e.savedAt).toISOString() }));
    await client.query(
      `INSERT INTO ${table} (profile_id, list, type, title_id, data, saved_at)
       SELECT $1, e.list, e.type, e.title_id, e.data, e.saved_at FROM jsonb_to_recordset($2::jsonb) AS e(list text, type text, title_id int, data jsonb, saved_at timestamptz)
       ON CONFLICT (profile_id, list, type, title_id) ${keep ? "DO NOTHING" : "DO UPDATE SET data = excluded.data, saved_at = excluded.saved_at"}`,
      [id, JSON.stringify(rows)],
    );
    await client.query(
      `DELETE FROM ${table} e USING (
         SELECT list, type, title_id, row_number() OVER (PARTITION BY list ORDER BY saved_at DESC) AS place FROM ${table} WHERE profile_id = $1
       ) r JOIN jsonb_each_text($2::jsonb) AS l(list, most) ON l.list = r.list
       WHERE r.place > l.most::int AND e.profile_id = $1 AND e.list = r.list AND e.type = r.type AND e.title_id = r.title_id`,
      [id, JSON.stringify(ENTRY_LIMITS)],
    );
  }
}
