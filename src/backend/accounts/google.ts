import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { defaultLocale, isLocale, type Locale } from "@/shared/i18n/config";
import { cleanEmail, loginCookie, safeNext, type AccountErrorCode } from "@/shared/lib/account";
import { siteUrl } from "@/shared/lib/metadata";
import { AVATARS, cleanName } from "@/shared/lib/profiles";
import { cleanText } from "@/shared/lib/sync";
import { transaction } from "@/backend/db/pool";
import { UNIQUE_VIOLATION } from "./accounts";
import { AccountError } from "./errors";
import { addressOf } from "./http";
import { limitSignup } from "./limits";
import { endSession, startSession, tokenOf } from "./session";

/*
 * OpenID Connect with Google, by the server: the browser goes to Google and comes back with a code, which this server
 * trades for a token that says who it was. https://developers.google.com/identity/openid-connect/openid-connect
 */
const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const COOKIE = "rideau_google";
const PATH = "/api/account/google";
const MINUTES = 10;
const WAIT_MS = 10_000;

const env = (name: string) => process.env[name]?.trim() || undefined;

/** Whether this server was given its keys from the Google Cloud console. */
export const googleReady = () => Boolean(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET"));
/** The address to enter there. While developing, the site is wherever the browser found it. */
const returnAddress = (request: Request) => `${process.env.NODE_ENV === "development" ? new URL(request.url).origin : siteUrl()}${PATH}/callback`;

const random = () => randomBytes(32).toString("base64url");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const tripCookie = (value: string, seconds: number) =>
  `${COOKIE}=${value}; Path=${PATH}; HttpOnly; SameSite=Lax; Max-Age=${seconds}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

function go(location: string, cookies: string[] = []) {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}
const back = (lang: Locale, problem?: AccountErrorCode) => go(`/${lang}/login${problem ? `?problem=${problem}` : ""}`, [tripCookie("", 0)]);

/** Sends the browser to Google. What must come back with it waits in a cookie that only this server can read. */
export function toGoogle(request: Request): Response {
  const query = new URL(request.url).searchParams;
  const asked = query.get("lang") ?? undefined;
  const lang = isLocale(asked) ? asked : defaultLocale;
  if (!googleReady()) return back(lang, "off");
  const trip = { state: random(), nonce: random(), verifier: random(), lang, next: safeNext(query.get("next"), lang) };
  const address = new URL(AUTH);
  address.search = new URLSearchParams({
    client_id: env("GOOGLE_CLIENT_ID")!,
    response_type: "code",
    scope: "openid email profile",
    redirect_uri: returnAddress(request),
    state: trip.state,
    nonce: trip.nonce,
    code_challenge: createHash("sha256").update(trip.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return go(address.href, [tripCookie(Buffer.from(JSON.stringify(trip)).toString("base64url"), MINUTES * 60)]);
}

interface Trip { state: string; nonce: string; verifier: string; lang: Locale; next: string }

function tripOf(request: Request): Trip | null {
  const value = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  try {
    const trip = JSON.parse(Buffer.from(value ?? "", "base64url").toString("utf8")) as Partial<Trip>;
    if (typeof trip.state !== "string" || !trip.state || typeof trip.nonce !== "string" || !trip.nonce || typeof trip.verifier !== "string" || !isLocale(trip.lang)) return null;
    // The cookie came from outside, so the address in it is checked again.
    return { state: trip.state, nonce: trip.nonce, verifier: trip.verifier, lang: trip.lang, next: safeNext(trip.next, trip.lang) };
  } catch {
    return null;
  }
}

interface Person { subject: string; email: string; name: string }

/** Asks Google who the code belongs to. The answer comes straight from Google over TLS, which stands for its signature. */
async function personOf(code: string, { nonce, verifier }: Trip, redirect: string): Promise<Person> {
  const response = await fetch(TOKEN, {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(WAIT_MS),
    body: new URLSearchParams({ code, client_id: env("GOOGLE_CLIENT_ID")!, client_secret: env("GOOGLE_CLIENT_SECRET")!, redirect_uri: redirect, grant_type: "authorization_code", code_verifier: verifier }),
  });
  if (!response.ok) throw new Error("google-token");
  const { id_token } = (await response.json()) as { id_token?: unknown };
  const claims = JSON.parse(Buffer.from(String(id_token).split(".")[1] ?? "", "base64url").toString("utf8")) as Record<string, unknown>;
  const email = cleanEmail(claims.email);
  const sound =
    ISSUERS.includes(claims.iss as string) && claims.aud === env("GOOGLE_CLIENT_ID") && typeof claims.exp === "number" && claims.exp * 1000 > Date.now() &&
    typeof claims.nonce === "string" && same(claims.nonce, nonce) && typeof claims.sub === "string" && claims.sub.length > 0 && claims.sub.length <= 255;
  // An address that Google has not checked could be someone else's.
  if (!sound || !email || claims.email_verified !== true) throw new Error("google-claims");
  return { subject: claims.sub as string, email, name: cleanName(cleanText(claims.given_name ?? claims.name, 200)) || cleanName(cleanText(email.split("@")[0], 200)) };
}

/** Finds the account of this person, or makes one. Gives the cookie of the new session. */
async function enter({ subject, email, name }: Person, address: string): Promise<string> {
  const find = "SELECT user_id FROM identities WHERE provider = 'google' AND subject = $1";
  const known = await transaction(async (client) => {
    const { rows } = await client.query<{ user_id: string }>(find, [subject]);
    return rows[0] ? startSession(client, rows[0].user_id) : null;
  });
  if (known) return known;
  await limitSignup(address);
  try {
    return await transaction(async (client) => {
      const { rows: [user] } = await client.query<{ id: string }>("INSERT INTO users (email) VALUES ($1) RETURNING id", [email]);
      await client.query("INSERT INTO identities (provider, subject, user_id) VALUES ('google', $1, $2)", [subject, user.id]);
      await client.query("INSERT INTO profiles (user_id, name, avatar) VALUES ($1, $2, $3)", [user.id, name, AVATARS[0]]);
      return startSession(client, user.id);
    });
  } catch (error) {
    // Sign-ups do not check who owns an address, so an account with a password is never opened or joined by its address alone.
    if ((error as { code?: string }).code === UNIQUE_VIOLATION) throw new AccountError("exists");
    throw error;
  }
}

/** The browser is back from Google. */
export async function fromGoogle(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const trip = tripOf(request);
  if (!trip) return back(defaultLocale, "google");
  if (!googleReady()) return back(trip.lang, "off");
  if (!same(query.get("state") ?? "", trip.state)) return back(trip.lang, "google");
  // Someone who presses Cancel at Google knows that they did.
  if (query.get("error") === "access_denied") return back(trip.lang);
  const code = query.get("code");
  if (!code) return back(trip.lang, "google");
  let person: Person;
  try {
    person = await personOf(code, trip, returnAddress(request));
  } catch (error) {
    console.error(`[accounts] Google did not confirm a login (${(error as Error).name})`);
    return back(trip.lang, "google");
  }
  try {
    const session = await enter(person, addressOf(request));
    await endSession(tokenOf(request));
    return go(trip.next, [session, tripCookie("", 0), loginCookie("google")]);
  } catch (error) {
    if (error instanceof AccountError) return back(trip.lang, error.code);
    console.error(`[accounts] ${(error as { code?: string }).code ?? (error as Error).name}`);
    return back(trip.lang, "off");
  }
}
