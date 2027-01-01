"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/frontend/components/ui/icons";
import { useI18n } from "@/frontend/i18n/provider";
import { MENU_ID } from "./header";
import { bottomNav, inSection, isEntry } from "./nav-links";

const place = "relative flex h-15 w-full flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors active:text-snow";

export function BottomNav() {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  // Its menu lies in the full header.
  if (isEntry(pathname, lang)) return null;
  return (
    <nav aria-label={t.nav.quick} className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/95 pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-5">
        {bottomNav.map(({ path, label, icon }) => {
          const current = inSection(pathname, path, lang);
          return (
            <li key={path}>
              <Link
                href={`/${lang}${path}`}
                aria-current={current ? "page" : undefined}
                className={`${place} ${current ? "text-snow" : "text-mute"}`}
              >
                {current && <span aria-hidden="true" className="glide absolute top-0 h-0.5 w-10 rounded-full bg-accent" style={{ viewTransitionName: "bottom-mark" }} />}
                <Icon name={icon} className={`size-6 transition-[translate] duration-200 ${current ? "-translate-y-0.5" : ""}`} />
                {t.nav[label]}
              </Link>
            </li>
          );
        })}
        <li>
          <button type="button" aria-haspopup="dialog" aria-label={t.nav.openMenu} className={`${place} text-mute`} onClick={() => (document.getElementById(MENU_ID) as HTMLDialogElement | null)?.showModal()}>
            <Icon name="menu" className="size-6" />
            {t.nav.menu}
          </button>
        </li>
      </ul>
    </nav>
  );
}
