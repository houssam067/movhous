import { LOCALE_PATH } from "@/shared/i18n/config";
import type { Profile } from "./profiles";

/** What the browser may know about the person who is logged in. */
export interface Account {
  id: string;
  email: string;
  profiles: Profile[];
}

export const PASSWORD_MIN = 10;
/** Far beyond any password, and small enough that hashing one cannot be used to keep the server busy. */
export const PASSWORD_MAX = 1000;
/** The name of a form field that only programs fill in. */
export const TRAP = "website";
export const EMAIL_MAX = 254;

/** Every way a request about an account can fail. The browser gets this word and nothing else. */
export type AccountErrorCode = "email" | "password" | "name" | "taken" | "wrong" | "limit" | "full" | "last" | "missing" | "signed-out" | "bad-request" | "off" | "link" | "no-mail" | "google" | "exists";

/** The ways to log in, in the order of their buttons. */
export const LOGIN_WAYS = ["google", "apple", "email"] as const;
export type LoginWay = (typeof LOGIN_WAYS)[number];
/** Remembers the way that was used last, for the badge on its button. It holds nothing else. */
export const LOGIN_COOKIE = "rideau_login";
export const loginCookie = (way: LoginWay) => `${LOGIN_COOKIE}=${way}; path=/; max-age=31536000; samesite=lax`;
export const toLoginWay = (value: string | undefined): LoginWay | null => LOGIN_WAYS.find((way) => way === value) ?? null;

/** The email as it is stored, or null when it cannot be one. */
export function cleanEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= EMAIL_MAX && /^[^\s@\0]+@[^\s@\0]+\.[^\s@\0]+$/.test(email) ? email : null;
}

export const isPassword = (value: unknown): value is string => typeof value === "string" && [...value].length >= PASSWORD_MIN && value.length <= PASSWORD_MAX;

/** What a link for a new password ends with. */
export const isResetToken = (value: unknown): value is string => typeof value === "string" && /^[\w-]{43}$/.test(value);

/** Where to go after logging in: only a page of this site, or its start. */
export function safeNext(value: unknown, lang: string): string {
  const home = `/${lang}`;
  if (typeof value !== "string" || !LOCALE_PATH.test(value) || /^\/..\/(login|signup|forgot|reset)\b/.test(value) || /[\\\0-\x1f]/.test(value)) return home;
  const base = "https://site.invalid";
  try {
    const url = new URL(value, base);
    return url.origin === base && LOCALE_PATH.test(url.pathname) && !url.pathname.includes("//") ? url.pathname + url.search : home;
  } catch {
    return home;
  }
}

/** What the browser remembers, to draw the right menu before the server has answered. */
export type KnownAccount = Pick<Account, "id" | "email">;
export const ACCOUNT_KEY = "rideau:account:v1";

export function parseAccount(raw: string | null): KnownAccount | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<KnownAccount> | null;
    return typeof data?.id === "string" && /^[0-9a-f-]{36}$/.test(data.id) && typeof data.email === "string" ? { id: data.id, email: data.email } : null;
  } catch {
    return null;
  }
}
