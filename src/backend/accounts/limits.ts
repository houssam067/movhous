import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/backend/db/pool";
import { AccountError } from "./errors";

const key = (kind: string, who: string) => createHash("sha256").update(`${kind}:${who}`).digest();

/** Attempts within the last minutes. Written down before it is counted, so that many at once all count. */
async function count(kind: string, who: string, most: number, minutes: number) {
  await db().query("INSERT INTO attempts (key) VALUES ($1)", [key(kind, who)]);
  const { rows } = await db().query<{ n: number }>("SELECT count(*)::int AS n FROM attempts WHERE key = $1 AND at > now() - make_interval(mins => $2)", [key(kind, who), minutes]);
  if (rows[0].n > most) throw new AccountError("limit");
}

const forget = (kind: string, who: string) => db().query("DELETE FROM attempts WHERE key = $1", [key(kind, who)]);

export async function limitLogin(email: string, address: string) {
  await db().query("DELETE FROM attempts WHERE at < now() - interval '1 day'");
  await count("login-address", address, 50, 15);
  await count("login-email", email, 10, 15);
}
export const loginWorked = (email: string) => forget("login-email", email);

export const limitSignup = (address: string) => count("signup-address", address, 20, 60);

/** A mailbox cannot be flooded, and nobody can try many addresses. Counted alike for addresses without an account. */
export async function limitReset(email: string, address: string) {
  await count("reset-address", address, 10, 60);
  await count("reset-email", email, 3, 60);
}
export const limitResetUse = (address: string) => count("reset-use", address, 20, 15);

/** For the pages that ask a logged-in person for the password again. */
export const limitConfirm = (userId: string) => count("confirm", userId, 10, 15);
export const confirmWorked = (userId: string) => forget("confirm", userId);
