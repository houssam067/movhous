"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/frontend/components/ui/icons";
import { useI18n } from "@/frontend/i18n/provider";
import { cssEase, prefersReducedMotion, TIME } from "@/frontend/lib/motion";
import { inSection, primaryNav } from "./nav-links";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The menu of wide screens. One light lies under its words: it follows the mouse and the keyboard, goes to what is
 * pressed, and otherwise rests on the page that is open. That page also shows its icon.
 */
export function MainNav({ className = "" }: { className?: string }) {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const list = useRef<HTMLUListElement>(null);
  const light = useRef<HTMLSpanElement>(null);
  /** Where each item was, so it can glide when an icon beside it comes or goes. */
  const places = useRef<number[]>([]);
  const [hot, setHot] = useState<number | null>(null);
  /** The link that was pressed, until the page it leads to is there. */
  const [pressed, setPressed] = useState<{ at: number; from: string } | null>(null);

  const current = primaryNav.findIndex(({ path }) => inSection(pathname, path, lang));
  const target = hot ?? (pressed?.from === pathname ? pressed.at : current);

  useBeforePaint(() => {
    const ul = list.current;
    const span = light.current;
    if (!ul || !span) return;
    const place = () => {
      const item = ul.children[target] as HTMLElement | undefined;
      span.toggleAttribute("data-off", !item);
      if (!item || !ul.offsetWidth) return;
      span.style.setProperty("--from", `${item.offsetLeft}px`);
      span.style.setProperty("--to", `${ul.offsetWidth - item.offsetLeft - item.offsetWidth}px`);
    };
    place();
    // Other fonts, another language or another window: it is simply there, without a journey.
    let first = true;
    const observer = new ResizeObserver(() => {
      if (!first) place();
      first = false;
    });
    observer.observe(ul);
    // From the second frame on it travels.
    const frame = requestAnimationFrame(() => { ul.closest(".nav-pill")?.setAttribute("data-ready", ""); });
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [target, current, lang]);

  useBeforePaint(() => {
    const items = [...(list.current?.children ?? [])] as HTMLElement[];
    const before = places.current;
    places.current = items.map((item) => item.offsetLeft);
    if (!before.length || prefersReducedMotion()) return;
    items.forEach((item, i) => {
      const by = before[i] - places.current[i];
      if (by) item.animate({ translate: [`${by}px`, "0px"] }, { duration: TIME.card, easing: cssEase("settle") });
    });
  }, [current]);

  // Another language has other words, and those did not come from anywhere.
  useEffect(() => { places.current = [...(list.current?.children ?? [])].map((item) => (item as HTMLElement).offsetLeft); }, [lang]);

  return (
    <nav aria-label={t.nav.main} className={className}>
      <div className="nav-pill relative rounded-full border border-snow/15 p-0.5 text-sm xl:p-1 xl:text-base">
        <div className="relative">
          <span ref={light} aria-hidden="true" className="nav-light" />
          <ul ref={list} className="relative flex" onPointerLeave={() => setHot(null)} onBlur={() => setHot(null)}>
            {primaryNav.map(({ path, label, menuIcon }, i) => {
              const open = i === current;
              return (
                <li key={label} onPointerEnter={(e) => e.pointerType === "mouse" && setHot(i)}>
                  <Link
                    href={`/${lang}${path}`}
                    aria-current={open ? "page" : undefined}
                    onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHot(i)}
                    onClick={(e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && setPressed({ at: i, from: pathname })}
                    className={`nav-item relative isolate inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-1.5 xl:px-3.5 ${open ? "font-bold text-snow" : `font-medium ${i === target ? "text-snow" : "text-snow/80"}`}`}
                  >
                    {open && <Icon name={menuIcon} filled={path === ""} className="nav-icon size-4.5 max-xl:hidden" />}
                    {t.nav[label]}
                    {/* Marks the page until the light is there. */}
                    {open && <span aria-hidden="true" className="nav-mark" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </nav>
  );
}
