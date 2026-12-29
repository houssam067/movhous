import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getDictionary } from "@/shared/i18n";
import { defaultLocale, isLocale, type Locale } from "@/shared/i18n/config";
import { fmt } from "@/shared/i18n/format";
import { cleanEmail, isPassword, isResetToken } from "@/shared/lib/account";
import { siteUrl } from "@/shared/lib/metadata";
import { db, transaction } from "@/backend/db/pool";
import { mailReady, sendMail } from "@/backend/mail";
import { AccountError } from "./errors";
import { limitReset, limitResetUse, loginWorked } from "./limits";
import { hashPassword } from "./password";

const MINUTES = 30;
const hash = (token: string) => createHash("sha256").update(token).digest();

/**
 * How a link reaches the person. Without a mail server, a site under development writes it to its own terminal;
 * a public site has no way to deliver it. A public site must also know its own address, since the link starts with it.
 */
export function resetWay(): "mail" | "terminal" | "off" {
  if (process.env.NODE_ENV !== "production") return mailReady() ? "mail" : "terminal";
  return mailReady() && process.env.SITE_URL?.trim() ? "mail" : "off";
}

/** Makes a link for the account with this email, if there is one. An older link stops working. */
async function deliver(email: string, lang: Locale) {
  const { rows } = await db().query<{ id: string; email: string }>("SELECT id, email FROM users WHERE lower(email) = $1", [email]);
  if (!rows[0]) return;
  const token = randomBytes(32).toString("base64url");
  await transaction(async (client) => {
    await client.query("DELETE FROM password_resets WHERE user_id = $1 OR expires_at < now()", [rows[0].id]);
    await client.query("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))", [hash(token), rows[0].id, MINUTES]);
  });
  // After the "#", so that no server on the way, this one included, writes the token in its log.
  const link = `${siteUrl()}/${lang}/reset#${token}`;
  if (!mailReady()) return console.info(`[accounts] No mail server is set. The link to choose a new password, for ${MINUTES} minutes:\n${link}`);
  const t = getDictionary(lang).account;
  await sendMail({ to: rows[0].email, subject: t.resetMailSubject, text: fmt(t.resetMailText, { link, minutes: MINUTES }) });
}

/** Answers before it looks for the account, so neither the answer nor its time tells whether there is one. */
export async function requestReset(body: Record<string, unknown>, address: string, later: (work: () => Promise<void>) => void) {
  const email = cleanEmail(body.email);
  if (!email) throw new AccountError("email");
  if (resetWay() === "off") throw new AccountError("no-mail");
  await limitReset(email, address);
  const lang = typeof body.lang === "string" && isLocale(body.lang) ? body.lang : defaultLocale;
  later(() => deliver(email, lang).catch((error: { code?: string; name?: string }) => {
    // The message may hold the address, so only the kind of failure is written down.
    console.error(`[accounts] A link for a new password was not sent (${error.code ?? error.name})`);
  }));
}

/** Uses the link up, changes the password and ends every session. */
export async function resetPassword(body: Record<string, unknown>, address: string) {
  if (!isPassword(body.password)) throw new AccountError("password");
  await limitResetUse(address);
  if (!isResetToken(body.token)) throw new AccountError("link");
  const token = hash(body.token);
  // Hashing a password is slow on purpose, so it is only done for a link that is good.
  if (!(await db().query("SELECT 1 FROM password_resets WHERE token_hash = $1 AND expires_at > now()", [token])).rowCount) throw new AccountError("link");
  const password = await hashPassword(body.password);
  const email = await transaction(async (client) => {
    const { rows } = await client.query<{ user_id: string }>("DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > now() RETURNING user_id", [token]);
    if (!rows[0]) throw new AccountError("link");
    const id = rows[0].user_id;
    await client.query("DELETE FROM password_resets WHERE user_id = $1", [id]);
    await client.query("DELETE FROM sessions WHERE user_id = $1", [id]);
    return (await client.query<{ email: string }>("UPDATE users SET password_hash = $2 WHERE id = $1 RETURNING lower(email) AS email", [id, password])).rows[0].email;
  });
  // Someone who guessed too often may log in with the new password at once.
  await loginWorked(email);
}
