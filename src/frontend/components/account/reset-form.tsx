"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { button } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { useHydrated } from "@/frontend/hooks/use-stored-value";
import { useI18n } from "@/frontend/i18n/provider";
import { isPassword, isResetToken, PASSWORD_MAX, type AccountErrorCode } from "@/shared/lib/account";
import { accountRequest } from "@/frontend/lib/account-client";
import { showToast } from "@/frontend/lib/toast";
import { PasswordField } from "./fields";

/** The page a link from the mail opens. The token stands after the "#", which browsers do not send to any server. */
export function ResetForm() {
  const { lang, t } = useI18n();
  const router = useRouter();
  const hydrated = useHydrated();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<AccountErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const token = hydrated ? location.hash.slice(1) : null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!isPassword(password)) {
      setError("password");
      return event.currentTarget.querySelector("input")?.focus();
    }
    setBusy(true);
    setError(null);
    const answer = await accountRequest("/reset", { body: { token, password } });
    if (answer.ok) {
      showToast(t.account.resetDone);
      return router.replace(`/${lang}/login`);
    }
    setBusy(false);
    setError(answer.error);
  };

  if (error === "link" || (token !== null && !isResetToken(token))) {
    return (
      <div className="page-x page-width min-h-[60svh]">
        <Notice as="h1" kind="error" title={t.account.resetTitle} text={t.account.errors.link}>
          <Link href={`/${lang}/forgot`} className={button("primary")}>{t.account.resetAgain}</Link>
        </Notice>
      </div>
    );
  }
  return (
    <div className="page-x page-width min-h-[60svh] py-12">
      <PageHeading title={t.account.resetTitle} text={t.account.resetIntro} />
      <form onSubmit={submit} noValidate className="mx-auto mt-8 grid max-w-md gap-5">
        <PasswordField label={t.account.newPassword} name="password" value={password} maxLength={PASSWORD_MAX} autoComplete="new-password" hint={t.account.passwordHint} error={error === "password" ? t.account.errors.password : null} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
        {error && error !== "password" && <p role="alert" className="font-semibold">{t.account.errors[error]}</p>}
        <button type="submit" aria-disabled={busy} className={button("primary", "mt-1 w-full aria-disabled:opacity-60")}>{busy ? t.account.busy : t.account.resetSave}</button>
      </form>
    </div>
  );
}
