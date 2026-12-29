"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";

/** Links that switch between views of one page. Each view has its own address. */
export function TabsNav({ label, items }: { label: string; items: { href: string; text: string; current: boolean }[] }) {
  const mark = `tab-${useId().replace(/\W/g, "")}`;
  const list = useRef<HTMLUListElement>(null);
  const at = items.findIndex((item) => item.current);

  // On phones a long set is one line that scrolls. The chosen view is brought into it.
  useEffect(() => {
    const el = list.current;
    const tab = el?.children[at] as HTMLElement | undefined;
    if (el && tab) el.scrollLeft = tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2;
  }, [at]);

  return (
    <nav aria-label={label} className="min-w-0 max-w-full">
      <ul ref={list} className="tabs relative inline-flex max-w-full rounded-lg bg-card p-1 max-sm:overflow-x-auto sm:flex-wrap">
        {items.map(({ href, text, current }, i) => (
          <li key={href} className="shrink-0">
            <Link
              href={href}
              scroll={false}
              aria-current={current ? "page" : undefined}
              className="relative inline-flex min-h-11 items-center rounded-md px-4 font-semibold text-mute transition-colors hover:text-snow focus-visible:-outline-offset-3 aria-[current=page]:text-ink sm:px-5"
            >
              {current && <span aria-hidden="true" className="glide absolute inset-0 rounded-md bg-snow" style={{ viewTransitionName: mark }} />}
              {/* Its own layer, so the mark glides underneath the words. */}
              <span className="glide-label relative" style={{ viewTransitionName: `${mark}-${i}` }}>{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
