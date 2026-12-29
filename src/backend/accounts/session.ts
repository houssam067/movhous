import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { db } from "@/backend/db/pool";

export const SESSION_COOKIE = "rideau_session";
const DAYS = 30;

const hash = (token: string) => createHash("sha256").update(token).digest();

const cookie = (value: string, seconds: number) =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

export const endCookie = () => cookie("", 0);

export function tokenOf(request: Request): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === SESSION_COOKIE && /^[\w-]{43}$/.test(value ?? "")) return value;
  }
  return null;
}

/** Starts a session and gives the cookie for it. Only here does the token exist in the clear. */
export async function startSession(on: Pool | PoolClient, userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await on.query("DELETE FROM sessions WHERE expires_at < now()");
  await on.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))", [hash(token), userId, DAYS]);
  return cookie(token, DAYS * 86_400);
}

export async function endSession(token: string | null) {
  if (token) await db().query("DELETE FROM sessions WHERE token_hash = $1", [hash(token)]);
}

export interface User { id: string; email: string }

export async function userOf(token: string | null): Promise<User | null> {
  if (!token) return null;
  const { rows } = await db().query<User>("SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()", [hash(token)]);
  return rows[0] ?? null;
}
