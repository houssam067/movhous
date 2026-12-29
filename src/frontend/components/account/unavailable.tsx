import Link from "next/link";
import { button } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import type { Locale } from "@/shared/i18n/config";
import type { Dictionary } from "@/shared/i18n/en";

/** Shown in the place of a form that could not work. */
export function AccountsUnavailable({ lang, t }: { lang: Locale; t: Dictionary }) {
  return (
    <div className="page-x page-width min-h-[60svh]">
      <Notice as="h1" kind="error" title={t.account.offTitle} text={t.account.offText}>
        <Link href={`/${lang}`} className={button("primary")}>{t.profiles.home}</Link>
        <Link href={`/${lang}/profiles`} className={button("ghost")}>{t.account.browserProfiles}</Link>
      </Notice>
    </div>
  );
}
