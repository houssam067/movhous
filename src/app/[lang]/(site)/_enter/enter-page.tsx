import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { EnterForm } from "@/frontend/components/account/enter-form";
import { currentUser } from "@/backend/accounts/current";
import { googleReady } from "@/backend/accounts/google";
import { getFeatured } from "@/backend/tmdb/leads";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { LOGIN_COOKIE, safeNext, toLoginWay, type AccountErrorCode } from "@/shared/lib/account";

/** What can go wrong on the way back from Google. */
const PROBLEMS: readonly AccountErrorCode[] = ["google", "exists", "limit", "off"];

interface Props { kind: "login" | "signup"; lang: Locale; t: Dictionary; query: Record<string, string | string[] | undefined> }

/** Logging in and signing up are the same page with other words and fields. */
export async function EnterPage({ kind, lang, query }: Props) {
  const user = await currentUser();
  // Without the database the page still shows its ways in, and says that they do not work at the moment.
  const off = user === "off";
  if (user && !off) redirect(`/${lang}/account`);
  // The page works without films, so TMDB may fail.
  const films = (await getFeatured(lang).catch(() => [])).flatMap(({ backdrop, title }) => (backdrop ? [{ path: backdrop, title }] : []));
  return (
    <EnterForm
      key={kind}
      kind={kind}
      next={safeNext(query.next, lang)}
      last={toLoginWay((await cookies()).get(LOGIN_COOKIE)?.value)}
      ready={{ google: googleReady() }}
      films={films}
      problem={off ? "off" : PROBLEMS.find((code) => code === query.problem) ?? null}
    />
  );
}
