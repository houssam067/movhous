"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Logo } from "@/frontend/components/brand/logo";
import { button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { useI18n } from "@/frontend/i18n/provider";
import { prefersReducedMotion } from "@/frontend/lib/motion";
import { ConnectionStatus } from "./connection-status";
import { canGoBack, markTheater } from "@/frontend/lib/theater-exit";

const LEAVE_MS = 240;

/** The theater hides the full navigation. The way out leads to the page people came from, or to the title's own page. */
export function TheaterBar() {
  const { lang, t } = useI18n();
  const router = useRouter();
  const bar = useRef<HTMLElement>(null);
  const { type, id } = useParams<{ type?: string; id?: string }>();
  const exit = type && id ? `/${lang}/${type}/${id}` : `/${lang}`;

  useEffect(() => markTheater(`${type}/${id}`), [type, id]);

  const leave = (event: React.MouseEvent) => {
    // A new tab, or an address that was opened directly, uses the link itself.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !canGoBack()) return;
    event.preventDefault();
    const room = bar.current?.parentElement;
    room?.classList.add("theater-leaving");
    setTimeout(() => router.back(), prefersReducedMotion() ? 0 : LEAVE_MS);
    // The room may be kept in memory, so it is left the way it was found.
    setTimeout(() => room?.classList.remove("theater-leaving"), LEAVE_MS * 5);
  };

  return (
    <header ref={bar} className="page-x page-width relative z-10 flex h-(--header) w-full items-center justify-between">
      <Link href={`/${lang}`} aria-label={t.nav.homeLink}><Logo /></Link>
      <div className="flex items-center gap-2">
      <ConnectionStatus />
      <Link href={exit} aria-label={t.theater.exit} onClick={leave} className={button("ghost", "max-sm:size-11 max-sm:px-0")}>
        <Icon name="close" />
        <span className="hidden sm:inline">{t.theater.exit}</span>
      </Link>
      </div>
    </header>
  );
}
