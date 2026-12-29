"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { ClickLight } from "@/frontend/components/motion/click-light";
import { TitleReveal } from "@/frontend/components/motion/title-reveal";
import { AvatarPicker } from "@/frontend/components/profiles/avatar-picker";
import { button } from "@/frontend/components/ui/button";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { begin, importNow, wasAsked } from "@/frontend/hooks/account-sync";
import { useActiveProfile } from "@/frontend/hooks/use-profiles";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { cleanEmail, EMAIL_MAX, isPassword, loginCookie, PASSWORD_MAX, PASSWORD_MIN, type Account, type AccountErrorCode, type LoginWay } from "@/shared/lib/account";
import { accountRequest } from "@/frontend/lib/account-client";
import { AVATARS, cleanName, NAME_LIMIT, type AvatarId } from "@/shared/lib/profiles";
import { showToast } from "@/frontend/lib/toast";
import { Field, PasswordField } from "./fields";
import { ImportLists } from "./import-lists";
import { LoginWays } from "./login-ways";

interface Props {
  kind: "login" | "signup";
  next: string;
  /** The button that was used last in this browser. */
  last: LoginWay | null;
  ready: { google: boolean };
  /** What went wrong at Google. */
  problem: AccountErrorCode | null;
  picture: { path: string; title: string } | null;
}

/** Logging in and making an account share their fields, their messages and what comes after. */
export function EnterForm({ kind, next, last, ready, problem, picture }: Props) {
  const { lang, t } = useI18n();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const here = useActiveProfile();
  const isNew = kind === "signup";
  // The profile this browser already uses is the first suggestion, until something else is chosen.
  const [chosen, setChosen] = useState<AvatarId | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const avatar = chosen ?? here?.avatar ?? AVATARS[0];
  const name = typed ?? here?.name ?? "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<AccountErrorCode | null>(problem);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [offer, setOffer] = useState(false);

  const toggle = () => {
    // Drawn at once, so that the first field can take the keyboard within the same press. Phones only open it then.
    flushSync(() => setOpen(!open));
    form.current?.querySelector<HTMLInputElement>('input[name="email"]')?.focus({ preventScroll: isNew });
  };

  const fail = (code: AccountErrorCode) => {
    setError(code);
    const input = { name: "name", email: "email", taken: "email", password: "password", wrong: "password" }[code as string];
    if (input) form.current?.querySelector<HTMLInputElement>(`input[name="${input}"]`)?.focus();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (isNew && !cleanName(name)) return fail("name");
    if (!cleanEmail(email)) return fail("email");
    if (isNew ? !isPassword(password) : !password) return fail(isNew ? "password" : "wrong");
    setBusy(true);
    setError(null);
    const answer = await accountRequest<Account>(`/${kind}`, { body: isNew ? { email, password, name, avatar } : { email, password } });
    if (!answer.ok) {
      setBusy(false);
      return fail(answer.error);
    }
    if (!(await begin(answer.data))) {
      setBusy(false);
      return showToast(t.toast.storageFailed);
    }
    document.cookie = loginCookie("email");
    showToast(fmt(isNew ? t.account.made : t.account.entered, { email: answer.data.email }));
    if (importNow().bring.length && !wasAsked()) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return setOffer(true);
    }
    router.push(next);
  };

  if (offer) {
    return (
      <div className="page-x page-width min-h-[60svh] py-12">
        <PageHeading title={t.account.importTitle} text={t.account.importText} />
        <ImportLists onDone={() => router.push(next)} />
      </div>
    );
  }

  const other = isNew ? "login" : "signup";
  const errorAt = (...codes: AccountErrorCode[]) => (error && codes.includes(error) ? t.account.errors[error] : null);
  const general = errorAt("limit", "off", "bad-request", "google", "exists");
  const typedLength = [...password].length;
  const link = "font-semibold text-snow underline underline-offset-4";
  const legal = { terms: <Link key="terms" href={`/${lang}/terms`} className={link}>{t.terms.title}</Link>, privacy: <Link key="privacy" href={`/${lang}/privacy`} className={link}>{t.privacy.title}</Link> };
  return (
    <ClickLight className="lights-down grid min-h-[calc(100svh-var(--header))] bg-ink lg:grid-cols-2">
      <div className="relative min-h-40 overflow-clip sm:min-h-56">
        {/* A film of this week. It stays in place while the form beside it grows. */}
        <div className="absolute inset-0 lg:sticky lg:top-(--header) lg:h-[calc(100svh-var(--header))]">
          <div className="absolute inset-0"><TmdbImage kind="backdrop" path={picture?.path ?? null} alt="" sizes="(min-width: 1024px) 50vw, 100vw" preload fallback={<div className="curtain absolute inset-0" />} /></div>
          <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/20 to-transparent lg:bg-linear-to-l lg:from-ink lg:via-transparent rtl:lg:bg-linear-to-r" />
          {picture && <p dir="auto" className="word-shade absolute bottom-4 start-4 max-w-[80%] rounded-md px-2 text-sm font-semibold text-white">{fmt(t.account.picture, { title: picture.title })}</p>}
        </div>
      </div>
      <div className="page-x relative z-[2] flex flex-col justify-center py-10">
        <div className="mx-auto w-full max-w-lg">
          <h1 className="type-title text-4xl sm:text-5xl"><TitleReveal text={isNew ? t.account.signUpTitle : t.account.logInTitle} /></h1>
          <p className="rise mt-4 text-pretty text-lg text-mute">{isNew ? t.account.signUpIntro : t.account.logInIntro}</p>
          <div className="mt-8"><LoginWays next={next} ready={ready} last={last} emailOpen={open} onEmail={toggle} /></div>
          {general && !open && <p role="alert" className="nudge mt-4 font-semibold">{general}</p>}
          {open && (
            <form ref={form} onSubmit={submit} noValidate className="rise mt-7 grid gap-5">
              {isNew && <AvatarPicker value={avatar} onChange={setChosen} />}
              {isNew && <Field label={t.account.profileName} name="name" type="text" value={name} maxLength={NAME_LIMIT} autoComplete="nickname" good={Boolean(cleanName(name))} error={errorAt("name")} onChange={(e) => { setTyped(e.target.value); setError(null); }} />}
              <Field label={t.account.email} name="email" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} maxLength={EMAIL_MAX} autoComplete={isNew ? "email" : "username"} good={Boolean(cleanEmail(email))} hint={cleanEmail(email) ? t.account.emailGood : undefined} error={errorAt("email", "taken")} onBlur={(e) => { if (email.trim() && !cleanEmail(email) && !(e.relatedTarget as Element | null)?.closest("a, button")) setError("email"); }} onChange={(e) => { setEmail(e.target.value); setError(null); }} />
              <PasswordField label={t.account.password} name="password" value={password} maxLength={PASSWORD_MAX} autoComplete={isNew ? "new-password" : "current-password"} good={isNew && isPassword(password)} progress={isNew ? typedLength / PASSWORD_MIN : undefined} hint={!isNew ? undefined : isPassword(password) ? t.account.passwordGood : typedLength ? fmt(t.account.passwordLeft, { n: PASSWORD_MIN - typedLength }) : t.account.passwordHint} error={errorAt("password", "wrong")} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
              {!isNew && <Link href={`/${lang}/forgot`} className="-mt-3 inline-flex min-h-11 items-center justify-self-start font-semibold text-mute underline underline-offset-4 hover:text-snow">{t.account.forgot}</Link>}
              {general && <p role="alert" className="nudge font-semibold">{general}</p>}
              <button type="submit" aria-disabled={busy} className={button("primary", "mt-1 w-full aria-disabled:opacity-60")}>{busy ? t.account.busy : isNew ? t.account.signUp : t.account.logIn}</button>
            </form>
          )}
          <p className="mt-7 text-center text-sm text-pretty text-mute">{t.account.legal.split(/\{(\w+)\}/).map((part) => legal[part as keyof typeof legal] ?? part)}</p>
          <p className="mt-2 text-center text-mute">
            {isNew ? t.account.haveOne : t.account.noneYet}{" "}
            <Link href={`/${lang}/${other}?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center font-bold text-snow underline underline-offset-4">{isNew ? t.account.logIn : t.account.signUp}</Link>
          </p>
        </div>
      </div>
    </ClickLight>
  );
}
