// npm run setup:keys: gives the public site its mail account, its contact address and its Google keys.
// Every part can be skipped with Enter. Nothing secret is shown or written to a file.
import { pathToFileURL } from "node:url";
import nodemailer from "nodemailer";
import { ask, safe, toVercel } from "./public.mjs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Google shows an app password in four groups of four characters. */
export const appPassword = (text) => {
  const code = text.replace(/\s/g, "");
  return /^[a-z0-9]{16}$/i.test(code) ? code : null;
};
export const isGoogleId = (text) => /^[\w-]+\.apps\.googleusercontent\.com$/.test(text);

/** Sends one message from the account to itself, so that a wrong password is found now and not by a visitor. */
async function tryMail(user, pass) {
  const transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass }, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 15000 });
  try {
    await transport.sendMail({ from: `MOVhous <${user}>`, to: user, subject: "MOVhous can send email", text: "This is the test of npm run setup:keys. Password links and error alerts of your site go out from this address." });
  } catch (error) {
    throw new Error(error.code === "EAUTH" ? "Gmail refused the address or the app password. Nothing was stored." : `Gmail could not be reached (${error.code ?? error.name}). Nothing was stored.`);
  } finally {
    transport.close();
  }
}

async function mail() {
  console.log("\n1/3 Email, for \"Forgot password?\" and error alerts");
  const user = await ask("Gmail address that sends them (Enter to skip): ");
  if (!user) return console.log("Skipped.");
  if (!EMAIL.test(user)) throw new Error("That is not an email address.");
  const pass = appPassword(await ask("App password of 16 characters, not your normal password (it stays hidden): ", true));
  if (!pass) throw new Error("An app password has 16 characters. Make one at https://myaccount.google.com/apppasswords");
  await tryMail(user, pass);
  console.log(`A test message is on its way to ${user}`);
  const values = { SMTP_HOST: "smtp.gmail.com", SMTP_PORT: "465", SMTP_USER: user, SMTP_PASSWORD: pass, MAIL_FROM: `MOVhous <${user}>`, ALERT_EMAIL: user };
  for (const [name, value] of Object.entries(values)) toVercel(name, value);
  console.log("Stored at Vercel. Error alerts go to the same address.");
}

async function contact() {
  console.log("\n2/3 Contact address on the privacy page. Every visitor can see it.");
  const address = await ask("Contact email address (Enter to skip): ");
  if (!address) return console.log("Skipped.");
  if (!EMAIL.test(address)) throw new Error("That is not an email address.");
  toVercel("PRIVACY_CONTACT", address);
  console.log("Stored at Vercel.");
}

async function google() {
  console.log("\n3/3 Continue with Google");
  const id = await ask("Client ID (Enter to skip): ");
  if (!id) return console.log("Skipped.");
  if (!isGoogleId(id)) throw new Error("A client ID ends with .apps.googleusercontent.com");
  const secret = await ask("Client secret (it stays hidden): ", true);
  if (!secret || /\s/.test(secret)) throw new Error("That is not a client secret.");
  toVercel("GOOGLE_CLIENT_ID", id);
  toVercel("GOOGLE_CLIENT_SECRET", secret);
  console.log("Stored at Vercel.");
}

async function run() {
  let failed = false;
  for (const part of [mail, contact, google]) {
    try {
      await part();
    } catch (error) {
      failed = true;
      console.error(`Not done: ${safe(error)}`);
    }
  }
  console.log(`\n${failed ? "Some parts are missing. Run this command again for them, and skip the others with Enter." : "Done."} The public site uses new values from its next publication.`);
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run();
