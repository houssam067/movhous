"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Avatar } from "@/frontend/components/profiles/avatar";
import { Logo } from "@/frontend/components/brand/logo";
import { AvatarPicker } from "@/frontend/components/profiles/avatar-picker";
import { button } from "@/frontend/components/ui/button";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { begin, importNow, wasAsked } from "@/frontend/hooks/account-sync";
import { useActiveProfile } from "@/frontend/hooks/use-profiles";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { cleanEmail, EMAIL_MAX, isPassword, loginCookie, PASSWORD_MAX, PASSWORD_MIN, type Account, type AccountErrorCode, type LoginWay } from "@/shared/lib/account";
import { accountRequest } from "@/frontend/lib/account-client";
import { AVATARS, cleanName, NAME_LIMIT, type AvatarId } from "@/shared/lib/profiles";
import { showToast } from "@/frontend/lib/toast";
import { cssEase, prefersReducedMotion, TIME } from "@/frontend/lib/motion";
import { EntryScreen, useEntryFilms, type EntryFilm } from "./entry-films";
import { Field, PasswordField } from "./fields";
import { Trap, trapped } from "./trap";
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
  films: EntryFilm[];
}

/** Logging in and making an account share their fields, their messages and what comes after. */
export function EnterForm({ kind: first, next, last, ready, problem, films }: Props) {
  const { lang, t } = useI18n();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const here = useActiveProfile();
  /** The other form opens in the same place, with the address of its page. */
  const [kind, setKind] = useState(first);
  const isNew = kind === "signup";
  const panel = useRef<HTMLDivElement>(null);
  const places = useRef<Map<Element, number> | null>(null);
  const [writing, setWriting] = useState(false);
  const show = useEntryFilms(films, writing);
  // The profile this browser already uses is the first suggestion, until something else is chosen.
  const [chosen, setChosen] = useState<AvatarId | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const avatar = chosen ?? here?.avatar ?? AVATARS[0];
  const name = typed ?? here?.name ?? "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<AccountErrorCode | null>(problem);
  /** The cards of the avatars are open. */
  const [picking, setPicking] = useState(false);
  /** The problem was there before anything was sent, so it stands above the ways in. */
  const [early, setEarly] = useState(problem !== null);
  const [busy, setBusy] = useState(false);
  const [offer, setOffer] = useState(false);

  const parts = () => [...(panel.current?.querySelectorAll("[data-glide]") ?? [])];
  const turn = (to: Props["kind"]) => {
    if (to === kind || busy) return;
    places.current = new Map(parts().map((part) => [part, part.getBoundingClientRect().top]));
    setKind(to);
    if (!early) setError(null);
    window.history.replaceState(null, "", `/${lang}/${to}?next=${encodeURIComponent(next)}`);
  };
  const heading = isNew ? t.account.signUpTitle : t.account.logInTitle;
  useEffect(() => {
    document.title = `${heading} | MOVhous`;
  }, [heading]);
  // What both forms have glides from its old place to the new one.
  useLayoutEffect(() => {
    const before = places.current;
    places.current = null;
    if (!before || prefersReducedMotion()) return;
    for (const part of parts()) {
      const from = before.get(part);
      const by = from === undefined ? 0 : from - part.getBoundingClientRect().top;
      if (by) part.animate({ translate: [`0 ${by}px`, "0 0"] }, { duration: TIME.window, easing: cssEase("settle") });
    }
  }, [kind]);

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
    setEarly(false);
    const answer = await accountRequest<Account>(`/${kind}`, { body: isNew ? { email, password, name, avatar, ...trapped(form.current) } : { email, password } });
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

  const errorAt = (...codes: AccountErrorCode[]) => (error && codes.includes(error) ? t.account.errors[error] : null);
  const general = errorAt("limit", "off", "bad-request", "google", "exists");
  const typedLength = [...password].length;
  const link = "font-semibold text-snow underline underline-offset-4";
  const legal = { terms: <Link key="terms" href={`/${lang}/terms`} className={link}>{t.terms.title}</Link>, privacy: <Link key="privacy" href={`/${lang}/privacy`} className={link}>{t.privacy.title}</Link> };
  const other = isNew ? "login" : "signup";
  const avatarButton = (
    <button type="button" aria-label={t.profiles.change} title={t.profiles.change} aria-expanded={picking} aria-controls="avatar-cards" onClick={() => setPicking(!picking)} className="press absolute end-0.5 top-0.5 grid size-11 place-items-center rounded-md">
      <Avatar id={avatar} className="size-9 rounded-md" />
    </button>
  );
  return (
    <div className="relative isolate flex min-h-svh flex-col overflow-clip bg-ink">
      <EntryScreen show={show} />
      <Link href={`/${lang}`} aria-label={t.nav.homeLink} className="absolute start-5 top-4 z-10 flex min-h-11 items-center rounded-md sm:start-8 sm:top-6"><Logo /></Link>
      <div ref={panel} data-enter className="relative mx-auto flex w-full max-w-[28.5rem] grow flex-col justify-center px-5 pb-8 pt-36 sm:pt-32 lg:pb-10 lg:pt-20">
        <div key={`title-${kind}`} className="rise">
          <h1 className="type-title text-[2.125rem] sm:text-[2.5rem]">{isNew ? t.account.signUpTitle : t.account.welcome}</h1>
          <p className="mt-3 text-pretty text-mute">{isNew ? t.account.signUpIntro : t.account.logInIntro}</p>
        </div>
        {general && early && <p role="alert" className="mt-5 rounded-md border border-snow/25 px-4 py-3 text-sm font-semibold">{general}</p>}
        <div data-glide className="mt-7"><LoginWays next={next} ready={ready} last={last} /></div>
        <div data-glide className="my-5 flex items-center gap-4 text-sm text-mute"><span className="h-px grow bg-snow/15" />{t.account.or}<span className="h-px grow bg-snow/15" /></div>
        <form ref={form} onSubmit={submit} onFocus={(event) => setWriting(event.target instanceof HTMLInputElement)} onBlur={() => setWriting(false)} noValidate className="grid gap-4">
          {isNew && (
            <div className="rise" style={{ "--d": "60ms" } as CSSProperties}>
              <Field label={t.account.profileName} name="name" type="text" value={name} maxLength={NAME_LIMIT} autoComplete="nickname" good={Boolean(cleanName(name))} error={errorAt("name")} onChange={(e) => { setTyped(e.target.value); setError(null); }} className="pr-14 rtl:pr-4 rtl:pl-14" end={avatarButton} />
              <div id="avatar-cards" hidden={!picking} className="mt-5">{picking && <AvatarPicker value={avatar} onChange={setChosen} />}</div>
            </div>
          )}
          <div data-glide><Field label={t.account.email} name="email" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} maxLength={EMAIL_MAX} autoComplete={isNew ? "email" : "username"} good={Boolean(cleanEmail(email))} error={errorAt("email", "taken")} onBlur={(e) => { if (email.trim() && !cleanEmail(email) && !(e.relatedTarget as Element | null)?.closest("a, button")) setError("email"); }} onChange={(e) => { setEmail(e.target.value); setError(null); }} /></div>
          <div data-glide><PasswordField label={t.account.password} name="password" value={password} maxLength={PASSWORD_MAX} autoComplete={isNew ? "new-password" : "current-password"} good={isNew && isPassword(password)} hint={!isNew ? undefined : isPassword(password) ? t.account.passwordGood : typedLength ? fmt(t.account.passwordLeft, { n: PASSWORD_MIN - typedLength }) : t.account.passwordHint} error={errorAt("password", "wrong")} onChange={(e) => { setPassword(e.target.value); setError(null); }} /></div>
          {!isNew && <Link href={`/${lang}/forgot`} className="page-enter -my-2 inline-flex min-h-11 items-center justify-self-start text-sm font-semibold text-mute underline underline-offset-4 hover:text-snow">{t.account.forgot}</Link>}
          {general && !early && <p role="alert" className="nudge font-semibold">{general}</p>}
          {isNew && <Trap />}
          <button type="submit" data-glide aria-disabled={busy} className={button("primary", "mt-1 min-h-12 w-full aria-disabled:opacity-60")}><span key={kind} className="page-enter">{busy ? t.account.busy : isNew ? t.account.signUp : t.account.logIn}</span></button>
        </form>
        <div data-glide className="mt-5 text-center">
          <p className="text-sm text-mute">{isNew ? t.account.haveOne : t.account.noneYet}</p>
          <Link href={`/${lang}/${other}?next=${encodeURIComponent(next)}`} replace onNavigate={(event) => { event.preventDefault(); turn(other); }} className={button("outline", "mt-2.5 min-h-12 w-full")}>{isNew ? t.account.logIn : t.account.signUp}</Link>
        </div>
        <p data-glide className="mt-5 text-pretty text-center text-sm text-mute">{t.account.legal.split(/\{(\w+)\}/).map((part) => legal[part as keyof typeof legal] ?? part)}</p>
      </div>
    </div>
  );
}
