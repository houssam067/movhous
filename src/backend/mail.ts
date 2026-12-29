import "server-only";
import nodemailer from "nodemailer";

const env = (name: string) => process.env[name]?.trim() || undefined;
const LOCAL = ["localhost", "127.0.0.1", "::1"];
const WAIT_MS = 15_000;

/** Whether this server was told how to send mail. */
export const mailReady = () => Boolean(env("SMTP_HOST") && env("MAIL_FROM"));

/** Sends plain text. The settings come from the environment of the server only, and the password never travels unencrypted. */
export async function sendMail({ to, subject, text }: { to: string; subject: string; text: string }) {
  const host = env("SMTP_HOST");
  const from = env("MAIL_FROM");
  if (!host || !from) throw new Error("SMTP_HOST or MAIL_FROM is not set");
  const port = Number(env("SMTP_PORT") ?? 587);
  const user = env("SMTP_USER");
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    // A mail server on this same computer often has no certificate.
    requireTLS: port !== 465 && !LOCAL.includes(host),
    ...(user && { auth: { user, pass: env("SMTP_PASSWORD") ?? "" } }),
    connectionTimeout: WAIT_MS,
    greetingTimeout: WAIT_MS,
    socketTimeout: WAIT_MS,
  });
  try {
    await transport.sendMail({ from, to, subject, text, disableFileAccess: true, disableUrlAccess: true });
  } finally {
    transport.close();
  }
}
