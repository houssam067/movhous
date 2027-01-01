import "server-only";
import { after } from "next/server";
import { siteUrl } from "@/shared/lib/metadata";
import { mailReady, sendMail } from "./mail";

const HOUR_MS = 3_600_000;
/** However much goes wrong, one server sends no more than this in an hour. */
const MOST = 10;
/** Someone who closes the page before it is there. Nothing is broken. */
const HARMLESS = new Set(["AbortError", "ResponseAborted", "ECONNRESET"]);

const sent = new Map<string, number>();

/** The kind of an error. Its message may hold an email address or what someone searched for, so it is left out. */
export function kindOf(error: unknown): string {
  const e = (typeof error === "object" && error !== null ? error : {}) as { code?: unknown; name?: unknown; digest?: unknown };
  const kind = typeof e.code === "string" && e.code ? e.code : typeof e.name === "string" && e.name ? e.name : "Error";
  return typeof e.digest === "string" ? `${kind} (digest ${e.digest})` : kind;
}

/** Writes to whoever runs the site, at most once an hour for the same problem. Without ALERT_EMAIL it does nothing. */
export async function alertOwner(place: string, kind: string, now = Date.now()): Promise<void> {
  const to = process.env.ALERT_EMAIL?.trim();
  if (!to || !mailReady() || HARMLESS.has(kind)) return;
  for (const [key, at] of sent) if (now - at >= HOUR_MS) sent.delete(key);
  const key = `${place} ${kind}`;
  if (sent.has(key) || sent.size >= MOST) return;
  sent.set(key, now);
  const text = `Something went wrong on ${siteUrl()}\n\nWhere: ${place}\nWhat: ${kind}\nWhen: ${new Date(now).toISOString()}\n\nThe logs of the project at https://vercel.com/dashboard say more. The same problem is not sent again for an hour.`;
  try {
    await sendMail({ to, subject: `MOVhous: ${kind} in ${place}`, text });
  } catch (error) {
    console.error(`[alert] not sent (${kindOf(error)})`);
  }
}

/** The same, once the visitor has the answer. */
export function alertLater(place: string, kind: string) {
  const send = () => alertOwner(place, kind);
  try {
    after(send);
  } catch {
    void send();
  }
}
