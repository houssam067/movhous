"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { button } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { cleanEmail, EMAIL_MAX, type AccountErrorCode } from "@/shared/lib/account";
import { accountRequest } from "@/frontend/lib/account-client";
import { Field } from "./fields";
import { Trap, trapped } from "./trap";

/** Asks for a link. What it says afterwards is the same whether an account has the address or not. */
export function ForgotForm() {
  const { lang, t } = useI18n();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<AccountErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const back = <Link href={`/${lang}/login`} className="inline-flex min-h-11 items-center justify-center font-bold text-snow underline underline-offset-4">{t.account.backToLogin}</Link>;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const input = form.querySelector("input");
    if (!cleanEmail(email)) {
      setError("email");
      return input?.focus();
    }
    setBusy(true);
    setError(null);
    const answer = await accountRequest("/forgot", { body: { email, lang, ...trapped(form) } });
    setBusy(false);
    if (answer.ok) setSent(true);
    else setError(answer.error);
  };

  if (sent) {
    return (
      <div role="status" className="page-x page-width min-h-[60svh]">
        <Notice as="h1" title={t.account.forgotSentTitle} text={fmt(t.account.forgotSentText, { email: email.trim() })}>{back}</Notice>
      </div>
    );
  }
  return (
    <div className="page-x page-width min-h-[60svh] py-12">
      <PageHeading title={t.account.forgotTitle} text={t.account.forgotIntro} />
      <form onSubmit={submit} noValidate className="mx-auto mt-8 grid max-w-md gap-5">
        <Field label={t.account.email} name="email" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} maxLength={EMAIL_MAX} autoComplete="username" error={error === "email" ? t.account.errors.email : null} onChange={(e) => { setEmail(e.target.value); setError(null); }} />
        {error && error !== "email" && <p role="alert" className="font-semibold">{t.account.errors[error]}</p>}
        <Trap />
        <button type="submit" aria-disabled={busy} className={button("primary", "mt-1 w-full aria-disabled:opacity-60")}>{busy ? t.account.busy : t.account.forgotSend}</button>
        {back}
      </form>
    </div>
  );
}
