"use client";

import { useSearchParams } from "next/navigation";
import { isRtl } from "@/shared/i18n/config";
import { useI18n } from "@/frontend/i18n/provider";
import { PHONE } from "@/frontend/hooks/use-sheet-drag";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";


/** The height that the header takes, in pixels. */
const headerHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header")) * 16;

/**
 * The parts of a long page behind tabs. The open one is in the address, so Back and a shared link lead to it.
 * Every part is in the document, where search engines read it, and only the open one is shown.
 */
export function TitleTabs({ label, tabs }: { label: string; tabs: { key: string; name: string; content: ReactNode }[] }) {
  const id = useId();
  const rtl = isRtl(useI18n().lang);
  const list = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  /** On phones the tabs stay under the header while the part below them scrolls. */
  const [stuck, setStuck] = useState(false);
  const address = useSearchParams().get("tab");
  const [seen, setSeen] = useState(address);
  const [wanted, setWanted] = useState(address);
  // Back and Forward change the address first.
  if (address !== seen) {
    setSeen(address);
    setWanted(address);
  }
  const at = Math.max(0, tabs.findIndex((tab) => tab.key === wanted));

  // On phones a long set is one line that scrolls. The open tab is brought into it.
  useEffect(() => {
    const el = list.current;
    const tab = el?.children[at] as HTMLElement | undefined;
    if (el && tab) el.scrollLeft = tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2;
  }, [at]);

  useEffect(() => {
    const el = top.current;
    if (!el) return;
    const header = headerHeight();
    // The room below counts as in view, so a jump from above it to past it is noticed too.
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < header + 1), { rootMargin: `-${header}px 0px 100000px 0px` });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  /** Another part starts at its beginning, also when the one before was scrolled. The tabs stay where they are:
      the header is told to stay as it is, because this step up is not somebody scrolling. */
  function press(key: string) {
    const hold = stuck && window.matchMedia(PHONE).matches;
    // Before the change: a shorter part already moves the page.
    if (hold) document.documentElement.setAttribute("data-header-hold", "");
    open(key);
    if (hold) requestAnimationFrame(() => {
      if (!top.current) return document.documentElement.removeAttribute("data-header-hold");
      // One pixel past the edge, so that the tabs still count as stuck after rounding.
      window.scrollTo({ top: Math.ceil(window.scrollY + top.current.getBoundingClientRect().top - headerHeight()) + 1, behavior: "instant" });
      setTimeout(() => document.documentElement.removeAttribute("data-header-hold"), 150);
    });
  }

  function open(key: string, how: "pushState" | "replaceState" = "pushState") {
    if (key === tabs[at].key) return;
    setWanted(key);
    const url = new URL(window.location.href);
    if (key === tabs[0].key) url.searchParams.delete("tab");
    else url.searchParams.set("tab", key);
    window.history[how](null, "", url);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const last = tabs.length - 1;
    const next = at === last ? 0 : at + 1;
    const previous = at === 0 ? last : at - 1;
    const to = { ArrowRight: rtl ? previous : next, ArrowLeft: rtl ? next : previous, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    // Walking along the tabs leaves no trail of addresses behind.
    open(tabs[to].key, "replaceState");
    (list.current?.children[to] as HTMLElement).focus({ preventScroll: true });
  }

  return (
    <>
      <div ref={top} aria-hidden="true" />
      <div data-stuck={stuck || undefined} className={`under-header page-x page-width max-md:sticky max-md:top-(--header) max-md:z-30 max-md:py-2 max-md:transition-[background-color,translate] ${stuck ? "max-md:bg-ink" : ""}`}>
        <div ref={list} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="tabs relative flex w-fit max-w-full overflow-x-auto rounded-lg bg-card p-1">
          {tabs.map(({ key, name }, i) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`${id}-${key}`}
              aria-selected={i === at}
              aria-controls={`${id}-${key}-panel`}
              tabIndex={i === at ? 0 : -1}
              onClick={() => press(key)}
              className="min-h-11 shrink-0 rounded-md px-4 font-semibold text-mute transition-colors hover:text-snow focus-visible:-outline-offset-3 aria-selected:bg-snow aria-selected:text-ink sm:px-5"
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {tabs.map(({ key, content }, i) => (
        <div key={key} role="tabpanel" id={`${id}-${key}-panel`} aria-labelledby={`${id}-${key}`} hidden={i !== at} className="tab-panel mt-8 max-md:mt-4 space-y-16">{content}</div>
      ))}
    </>
  );
}
