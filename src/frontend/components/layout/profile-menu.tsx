"use client";

import * as m from "motion/react-m";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useRef, useState, type CSSProperties } from "react";
import { iconButton } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Avatar } from "@/frontend/components/profiles/avatar";
import { useDismiss } from "@/frontend/hooks/use-dismiss";
import { useAccount } from "@/frontend/hooks/use-account";
import { useLogOut } from "@/frontend/hooks/use-log-out";
import { useActiveProfile, useProfiles } from "@/frontend/hooks/use-profiles";
import { useI18n } from "@/frontend/i18n/provider";
import { slide } from "@/frontend/lib/motion";
import { isCurrent, personalNav } from "./nav-links";
import { ThemeButton } from "./theme-button";

/** The avatar of the profile in use, or a plain figure without one. */
function Face() {
  const profile = useActiveProfile();
  return profile ? <Avatar id={profile.avatar} className="size-8 rounded-full" /> : <Icon name="user" className="size-6" />;
}

const profilePath = (any: boolean) => (any ? "/profiles" : "/profiles/new");

/** The way to the profiles in the side menu of phones. */
export function ProfileLink({ onClick }: { onClick: () => void }) {
  const { lang, t } = useI18n();
  const any = useProfiles().list.length > 0;
  return <Link href={`/${lang}${profilePath(any)}`} aria-label={any ? t.profiles.choose : t.profiles.create} onClick={onClick} className={iconButton}><Face /></Link>;
}

/** To the login and back to the page one was on. */
function useEnterPath() {
  const { lang } = useI18n();
  const pathname = usePathname();
  return (page: "login" | "signup") => `/${lang}/${page}?next=${encodeURIComponent(pathname)}`;
}

/** The account's lines in a menu: ways in, or the account and the way out. */
export function AccountLinks({ onDone, className }: { onDone: () => void; className: string }) {
  const { lang, t } = useI18n();
  const account = useAccount();
  const enter = useEnterPath();
  const logOut = useLogOut();
  const line = `flex min-h-11 w-full items-center rounded-md font-semibold transition-colors hover:bg-raise ${className}`;
  return account ? (
    <>
      <li><Link href={`/${lang}/account`} onClick={onDone} className={line}>{t.account.title}</Link></li>
      <li><button type="button" onClick={() => { onDone(); void logOut(); }} className={line}>{t.account.logOut}</button></li>
    </>
  ) : (
    <>
      <li><Link href={enter("login")} onClick={onDone} className={line}>{t.account.logIn}</Link></li>
      <li><Link href={enter("signup")} onClick={onDone} className={line}>{t.account.signUp}</Link></li>
    </>
  );
}

export function ProfileMenu() {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const profile = useActiveProfile();
  const account = useAccount();
  useDismiss(root, open, useCallback((reason) => {
    setOpen(false);
    if (reason === "escape") trigger.current?.focus();
  }, []));

  return (
    <div ref={root} className="relative hidden md:block">
      <button ref={trigger} type="button" className={iconButton} aria-label={t.nav.profile} aria-expanded={open} aria-controls="profile-menu" onClick={() => setOpen((o) => !o)}>
        <Face />
      </button>
      <AnimatePresence>
        {open && (
          <m.div
            id="profile-menu"
            {...slide(-10)}
            className="lights-up absolute end-0 top-13 w-72 rounded-panel border border-line bg-pit p-2 shadow-2xl"
          >
            <nav aria-label={t.nav.profile}>
              <Link href={`/${lang}${profilePath(profile !== null)}`} onClick={() => setOpen(false)} className="drop mb-2 flex min-h-14 items-center gap-3 rounded-md px-3 transition-colors hover:bg-raise">
                <Face />
                <span className="min-w-0">
                  {profile && <span dir="auto" className="block truncate font-bold">{profile.name}</span>}
                  <span className={profile ? "block text-sm text-mute" : "font-bold"}>{profile ? t.profiles.choose : t.profiles.create}</span>
                </span>
              </Link>
              <ul className="border-t border-line pt-2">
                {personalNav.map(({ path, label, icon }, i) => (
                  <li key={path} className="drop" style={{ "--i": i } as CSSProperties}>
                    <Link
                      href={`/${lang}${path}`}
                      aria-current={isCurrent(pathname, `/${lang}${path}`, lang) ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className="group/item flex min-h-11 items-center gap-3 rounded-md px-3 font-semibold transition-colors hover:bg-raise aria-[current=page]:bg-raise"
                    >
                      <Icon name={icon} className="size-5 text-mute transition-colors group-hover/item:text-snow group-aria-[current=page]/item:text-accent" />
                      {t.nav[label]}
                    </Link>
                  </li>
                ))}
                {/* Its words start where those of the entries with an icon do. */}
                <li className="drop" style={{ "--i": personalNav.length } as CSSProperties}><ThemeButton className="ps-11" /></li>
              </ul>
              <ul className="mt-2 border-t border-line pt-2"><AccountLinks onDone={() => setOpen(false)} className="ps-11" /></ul>
            </nav>
            <p className="mt-2 border-t border-line px-3 pb-2 pt-3 text-sm text-mute wrap-anywhere">{account ? account.email : t.nav.noAccount}</p>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
