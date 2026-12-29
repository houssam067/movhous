import "server-only";
import { cookies } from "next/headers";
import { accountsReady } from "./accounts";
import { SESSION_COOKIE, userOf, type User } from "./session";

/** Who is asking for a page. "off" when the database cannot say. */
export async function currentUser(): Promise<User | null | "off"> {
  if (!(await accountsReady())) return "off";
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? null;
  return userOf(token).catch(() => "off" as const);
}
