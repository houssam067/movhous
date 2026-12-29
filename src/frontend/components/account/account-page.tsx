"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { button, sectionTitle } from "@/frontend/components/ui/button";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { importNow, removeAccount } from "@/frontend/hooks/account-sync";
import { useAccount } from "@/frontend/hooks/use-account";
import { useLogOut } from "@/frontend/hooks/use-log-out";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { isPassword, PASSWORD_MAX, type AccountErrorCode } from "@/shared/lib/account";
import { accountRequest } from "@/frontend/lib/account-client";
import { showToast } from "@/frontend/lib/toast";
import { Field, PasswordField } from "./fields";
import { ImportLists } from "./import-lists";

function Section({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-x-10 gap-y-5 border-t border-line py-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div>
        <h2 id={id} className={sectionTitle}>{title}</h2>
        {text && <p className="mt-2 text-pretty text-mute">{text}</p>}
      </div>
      <div className="max-w-2xl">{children}</div>
    </section>
  );
}

function ChangePassword({ email }: { email: string }) {
  const { t } = useI18n();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<AccountErrorCode | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!current) return setError("wrong");
    if (!isPassword(password)) return setError("password");
    setBusy(true);
    setError(null);
    const answer = await accountRequest("/password", { body: { current, password } });
    setBusy(false);
    if (!answer.ok) return setError(answer.error);
    setCurrent("");
    setPassword("");
    showToast(t.account.passwordChanged);
  };

  return (
    <form onSubmit={submit} noValidate className="grid max-w-md gap-5">
      {/* Tells a password manager whose password this is. */}
      <input type="hidden" name="username" autoComplete="username" value={email} />
      <PasswordField label={t.account.currentPassword} name="current" value={current} maxLength={PASSWORD_MAX} autoComplete="current-password" error={error === "wrong" ? t.account.wrongPassword : null} onChange={(e) => { setCurrent(e.target.value); setError(null); }} />
      <PasswordField label={t.account.newPassword} name="password" value={password} maxLength={PASSWORD_MAX} autoComplete="new-password" hint={t.account.passwordHint} error={error === "password" ? t.account.errors.password : null} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
      {error && error !== "wrong" && error !== "password" && <p role="alert" className="font-semibold">{t.account.errors[error]}</p>}
      <button type="submit" aria-disabled={busy} className={button("ghost", "justify-self-start aria-disabled:opacity-60")}>{busy ? t.account.busy : t.account.changePassword}</button>
    </form>
  );
}

function DeleteAccount({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const { lang, t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  /** The password, or the email address of an account without one. */
  const [proof, setProof] = useState("");
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<AccountErrorCode | "sure" | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!proof) return setError("wrong");
    if (!sure) return setError("sure");
    setBusy(true);
    setError(null);
    const failed = await removeAccount(hasPassword ? { password: proof } : { email: proof });
    if (failed) {
      setBusy(false);
      return setError(failed);
    }
    showToast(t.account.deleted);
    router.push(`/${lang}`);
  };

  if (!open) return <button type="button" className={button("outline")} onClick={() => setOpen(true)}>{t.account.delete}</button>;
  return (
    <form onSubmit={submit} noValidate className="grid max-w-md gap-5">
      <input type="hidden" name="username" autoComplete="username" value={email} />
      {hasPassword ? <PasswordField autoFocus label={t.account.password} name="password" value={proof} maxLength={PASSWORD_MAX} autoComplete="current-password" error={error === "wrong" ? t.account.wrongPassword : null} onChange={(e) => { setProof(e.target.value); setError(null); }} />
        : <Field autoFocus label={t.account.email} name="email" type="email" autoComplete="off" value={proof} hint={fmt(t.account.googleDelete, { email })} error={error === "wrong" ? fmt(t.account.googleDelete, { email }) : null} onChange={(e) => { setProof(e.target.value); setError(null); }} />}
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" checked={sure} onChange={(e) => { setSure(e.target.checked); setError(null); }} className="size-5 shrink-0 accent-accent" />
        {t.account.deleteSure}
      </label>
      {error && error !== "wrong" && <p role="alert" className="font-semibold">{error === "sure" ? t.account.deleteTick : t.account.errors[error]}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" aria-disabled={busy} className={button("primary", "aria-disabled:opacity-60")}>{busy ? t.account.busy : t.account.deleteYes}</button>
        <button type="button" className={button("ghost")} onClick={() => { setOpen(false); setProof(""); setSure(false); setError(null); }}>{t.profiles.cancel}</button>
      </div>
    </form>
  );
}

const nothing = () => () => {};

export function AccountPage({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const { lang, t } = useI18n();
  const logOut = useLogOut();
  // Known here once the browser has taken over the account.
  const account = useAccount();
  const [brought, setBrought] = useState(false);
  const toBring = useSyncExternalStore(nothing, () => account !== null && importNow().bring.length > 0, () => false);

  const download = async () => {
    const answer = await accountRequest("/export", { method: "GET" });
    if (!answer.ok) return showToast(t.account.errors[answer.error]);
    const url = URL.createObjectURL(new Blob([JSON.stringify(answer.data, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "movhous-account.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="page-x page-width min-h-[60svh] py-12">
      <PageHeading title={t.account.title} text={email} />
      <Section title={t.profiles.list} text={t.profiles.chooseIntro}>
        <div className="flex flex-wrap gap-3">
          <Link href={`/${lang}/profiles`} className={button("ghost")}>{t.profiles.choose}</Link>
          <button type="button" className={button("ghost")} onClick={logOut}>{t.account.logOut}</button>
        </div>
      </Section>
      {toBring && !brought && <Section title={t.account.importTitle} text={t.account.importText}><ImportLists onDone={() => setBrought(true)} onRefuse={null} /></Section>}
      <Section title={t.account.changePassword} text={hasPassword ? t.account.changeText : undefined}>{hasPassword ? <ChangePassword email={email} /> : <p>{t.account.googleOnly}</p>}</Section>
      <Section title={t.account.download} text={t.account.downloadText}><button type="button" className={button("ghost")} onClick={download}>{t.account.downloadYes}</button></Section>
      <Section title={t.account.delete} text={t.account.deleteText}><DeleteAccount email={email} hasPassword={hasPassword} /></Section>
    </div>
  );
}
