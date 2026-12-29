"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Logo } from "@/frontend/components/brand/logo";
import { SearchBox } from "@/frontend/components/search/search-box";
import { iconButton } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { SheetGrip } from "@/frontend/components/ui/sheet";
import { useNews } from "@/frontend/hooks/use-follows";
import { useSheetDrag } from "@/frontend/hooks/use-sheet-drag";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { AlertsBell, AlertsSheet, UnseenCount } from "./alerts";
import { ConnectionStatus } from "./connection-status";
import { LanguageSwitch } from "./language-switch";
import { bottomNav, inSection, isCurrent, personalNav, primaryNav } from "./nav-links";
import { AccountLinks, ProfileLink, ProfileMenu } from "./profile-menu";
import { ThemeButton } from "./theme-button";

/** Pixels of scrolling over which the header goes from clear to black. */
const FADE_DISTANCE = 220;
/** Pages that start with words need the bar behind it sooner, or the words run into the logo. */
const FADE_PLAIN = 24;
/** On phones the header stays for the first stretch of a page, and small movements of a finger do not count. */
const KEEP_UNTIL = 160;
const MOVED = 8;

/** The menu lies in the header. The bar at the bottom of phones opens it too. */
export const MENU_ID = "site-menu";

export function Header() {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const [searching, setSearching] = useState(false);
  const [alerts, setAlerts] = useState(false);
  const { list: followed, unseen } = useNews(true);

  useEffect(() => {
    menu.current?.close();
    document.documentElement.removeAttribute("data-header-away");
  }, [pathname]);

  const closeMenu = () => {
    if (menu.current) menu.current.style.translate = "";
    menu.current?.close();
  };
  useSheetDrag(menu, menu, closeMenu);

  // An open dialog hides the page's scrollbar. Its width keeps the page where it was.
  useEffect(() => {
    const measure = () => {
      if (document.querySelector("dialog[open]")) return;
      document.documentElement.style.setProperty("--scrollbar", `${window.innerWidth - document.documentElement.clientWidth}px`);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    // Written straight to the element, so scrolling never re-renders the header.
    let last = window.scrollY;
    const paint = () => {
      const now = Math.max(0, window.scrollY);
      const root = document.documentElement;
      // The page moved itself, so the header stays as it is.
      if (root.hasAttribute("data-header-hold")) last = now;
      if (Math.abs(now - last) > MOVED) {
        // Only styles for phones answer to this.
        root.toggleAttribute("data-header-away", now > last && now > KEEP_UNTIL);
        last = now;
      }
      const distance = document.querySelector(".scene-parallax") ? FADE_DISTANCE : FADE_PLAIN;
      header.current?.style.setProperty("--header-solid", String(Math.min(1, window.scrollY / distance)));
    };
    paint();
    window.addEventListener("scroll", paint, { passive: true });
    return () => window.removeEventListener("scroll", paint);
  }, []);

  return (
    <header ref={header} className="site-header lights-down sticky top-0 z-40">
      <div className="page-x page-width flex h-(--header) items-center gap-1">
        <button type="button" className={`${iconButton} -ms-2.5 max-md:hidden lg:hidden`} aria-label={t.nav.openMenu} aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
          <Icon name="menu" className="size-6" />
        </button>
        <Link href={`/${lang}`} aria-label={t.nav.homeLink} className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label={t.nav.main} className={`ms-2 me-auto hidden lg:block xl:ms-6 ${searching ? "max-[90rem]:invisible" : ""}`}>
          <ul className="nav-pill flex rounded-full border border-snow/15 p-0.5 text-sm xl:p-1 xl:text-base">
            {primaryNav.map(({ path, label }) => {
              const href = `/${lang}${path}`;
              const current = inSection(pathname, path, lang);
              return (
                <li key={label}>
                  <Link
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={`relative isolate inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-1.5 transition-colors duration-200 xl:px-3.5 ${
                      current ? "font-bold text-snow" : "font-medium text-snow/80 hover:bg-snow/10 hover:text-snow"
                    }`}
                  >
                    {current && path === "" && <Icon name="home" filled className="size-4.5 max-xl:hidden" />}
                    {t.nav[label]}
                    {/* The browser carries this mark from the old page's link to the new one. */}
                    {current && <span aria-hidden="true" className="glide nav-mark" style={{ viewTransitionName: "nav-mark" }} />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ms-auto flex items-center gap-1 lg:ms-0">
          <SearchBox open={searching} setOpen={setSearching} />
          <AlertsBell unseen={unseen} onOpen={() => setAlerts(true)} />
          <ConnectionStatus />
          <LanguageSwitch className="hidden md:inline-flex" />
          <ProfileMenu />
        </div>
      </div>

      <dialog
        ref={menu}
        id={MENU_ID}
        aria-label={t.nav.menu}
        className="menu-drawer lights-up m-0 h-dvh max-h-none w-full max-w-xs overscroll-contain border-r border-line bg-pit backdrop:bg-black/80 max-md:mt-auto max-md:h-auto max-md:max-h-[88dvh] max-md:max-w-none max-md:rounded-t-panel max-md:border-e-0 max-md:border-t max-md:pb-[env(safe-area-inset-bottom)]"
        onClick={(event) => event.target === menu.current && menu.current.close()}
      >
        <div className="flex min-h-full flex-col p-4 max-md:pt-2">
          <SheetGrip className="mb-1" />
          <div className="flex items-center justify-between ps-2">
            <Logo />
            <button type="button" className={iconButton} data-turn aria-label={t.nav.closeMenu} onClick={() => menu.current?.close()}>
              <Icon name="close" className="size-6" />
            </button>
          </div>
          <nav aria-label={t.nav.menu} className="mt-4">
            {/* On phones without what the bar at the bottom has. */}
            <ul>
              {primaryNav.map(({ path, label }, i) => (
                <li key={label} style={{ "--i": i } as CSSProperties} className={bottomNav.some((entry) => entry.path === path) ? "max-md:hidden" : ""}>
                  <Link
                    href={`/${lang}${path}`}
                    aria-current={inSection(pathname, path, lang) ? "page" : undefined}
                    className="flex min-h-12 items-center border-s-3 border-transparent ps-4 text-xl font-semibold text-mute transition-colors hover:text-snow aria-[current=page]:border-accent aria-[current=page]:font-extrabold aria-[current=page]:text-snow"
                    onClick={() => menu.current?.close()}
                  >
                    {t.nav[label]}
                  </Link>
                </li>
              ))}
            </ul>
            <ul className="mt-3 border-t border-line pt-2 md:hidden">
              {personalNav.slice(1).map(({ path, label, icon }, i) => (
                <li key={path} style={{ "--i": primaryNav.length + i } as CSSProperties}>
                  <Link
                    href={`/${lang}${path}`}
                    aria-current={isCurrent(pathname, `/${lang}${path}`, lang) ? "page" : undefined}
                    className="flex min-h-11 items-center gap-3 rounded-md ps-4 font-semibold transition-colors hover:bg-raise aria-[current=page]:bg-raise"
                    onClick={() => menu.current?.close()}
                  >
                    <Icon name={icon} className="size-5 text-mute" />
                    {t.nav[label]}
                  </Link>
                </li>
              ))}
              <li style={{ "--i": primaryNav.length + personalNav.length - 1 } as CSSProperties}>
                <button type="button" aria-haspopup="dialog" aria-label={unseen ? fmt(t.follows.bellUnseen, { n: unseen }) : undefined} className="flex min-h-11 w-full items-center gap-3 rounded-md ps-4 pe-4 text-start font-semibold transition-colors hover:bg-raise" onClick={() => { closeMenu(); setAlerts(true); }}>
                  <Icon name="bell" className="size-5 text-mute" />
                  {t.follows.bell}
                  <UnseenCount n={unseen} className="ms-auto" />
                </button>
              </li>
              {/* Its words start where those of the entries with an icon do. */}
              <li style={{ "--i": primaryNav.length + personalNav.length } as CSSProperties}><ThemeButton className="ps-12" /></li>
            </ul>
            <ul className="mt-2 border-t border-line pt-2 md:hidden"><AccountLinks onDone={() => menu.current?.close()} className="ps-12" /></ul>
          </nav>
          <div className="mt-auto flex items-center justify-between ps-2 pt-2 md:hidden">
            <LanguageSwitch className="inline-flex text-lg" />
            <ProfileLink onClick={() => menu.current?.close()} />
          </div>
        </div>
      </dialog>
      {alerts && <AlertsSheet list={followed} unseen={unseen} onClose={() => setAlerts(false)} />}
    </header>
  );
}
