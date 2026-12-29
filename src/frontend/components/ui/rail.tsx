"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { isRtl } from "@/shared/i18n/config";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { prefersReducedMotion } from "@/frontend/lib/motion";
import { pageTarget } from "@/frontend/lib/rail";
import { sectionTitle } from "./button";
import { Icon } from "./icons";

interface Props {
  title: string;
  /** One line under the title, for example the criteria behind the list. */
  text?: string;
  href?: string;
  /** A control beside the title, for example a period switch. */
  action?: ReactNode;
  /** For lists where the position means something. */
  ordered?: boolean;
  /** Each child is one item. */
  children: ReactNode;
}

/** A horizontal list: swipe on touch screens, arrows on desktop, Tab and the arrow keys on the keyboard. */
export function Rail({ title, text, href, action, ordered, children }: Props) {
  const { lang, t } = useI18n();
  const rtl = isRtl(lang);
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    // Right to left, the browser counts from zero down.
    const at = Math.abs(el.scrollLeft);
    const start = at < 8;
    const end = at + el.clientWidth > el.scrollWidth - 8;
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }));
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
    // Measured again when items are added.
  }, [measure, children]);

  // A row below the first screen plays its entrance once, when it is reached. Written straight to the element,
  // because nothing in React depends on it.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion() || el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.reveal = "waiting";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.reveal = "shown";
        observer.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      delete el.dataset.reveal;
    };
  }, []);

  /** Moves by whole items, so a poster is never left cut in half at the start of the row. */
  const scroll = (direction: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    const inset = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;
    const items = ([...el.children] as HTMLElement[]).map((item) => {
      const start = rtl ? el.clientWidth - item.offsetLeft - item.offsetWidth : item.offsetLeft;
      return { start, end: start + item.offsetWidth };
    });
    const left = pageTarget(items, { left: Math.abs(el.scrollLeft), width: el.clientWidth, inset }, direction);
    el.scrollTo({ left: rtl ? -left : left, behavior: prefersReducedMotion() ? "instant" : "smooth" });
  };

  /** Left and right walk along the row, Home and End jump to its ends. */
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const items = [...event.currentTarget.children];
    const at = items.findIndex((item) => item.contains(event.target as Node));
    const to = { ArrowRight: at + (rtl ? -1 : 1), ArrowLeft: at + (rtl ? 1 : -1), Home: 0, End: items.length - 1 }[event.key];
    if (to === undefined || at === -1) return;
    // The theater uses the same keys to seek. Inside a row they belong to the row.
    event.preventDefault();
    event.stopPropagation();
    const item = items[to];
    const link = item?.querySelector<HTMLElement>("a") ?? item?.querySelector<HTMLElement>("button");
    if (!link) return;
    link.focus({ preventScroll: true });
    item.scrollIntoView({ block: "nearest", inline: "nearest", behavior: prefersReducedMotion() ? "instant" : "smooth" });
  };

  const List = ordered ? "ol" : "ul";
  const arrow = "rail-arrow absolute inset-y-0 z-20 hidden w-[clamp(2.75rem,4vw,4rem)] items-center justify-center bg-ink/60 text-snow hover:bg-ink/85 pointer-fine:flex";
  const side = (value: 1 | -1) => ({ "--side": value }) as CSSProperties;

  return (
    <section ref={root} aria-labelledby={id} className="rail">
      {/* The name and its link share a line on every screen. The note and the control go under them. */}
      <div className="rail-title page-x page-width mb-1 grid grid-cols-[1fr_auto] items-center gap-x-5">
        <h2 id={id} className={`${sectionTitle} min-w-0`}>{title}</h2>
        {href && (
          <Link href={href} aria-label={fmt(t.common.viewAllOf, { name: title })} className="group/all -my-2 inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-bold text-mute transition-colors hover:text-snow">
            {t.common.viewAll}
            <Icon name="right" className="size-4 transition-transform duration-200 group-hover/all:translate-x-1 rtl:group-hover/all:-translate-x-1" />
          </Link>
        )}
        {(text || action) && (
          <div className="col-span-2 mt-1.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            {text && <p className="max-w-5xl text-pretty text-sm text-mute">{text}</p>}
            {action}
          </div>
        )}
      </div>
      <div className="page-width relative overflow-x-clip">
        {/* The padding leaves room for the lifted poster, its shadow and the focus ring, which scrolling would clip. */}
        <List ref={scroller as never} onScroll={measure} onKeyDown={onKeyDown} className="rail-scroll page-x -mb-4 flex gap-2.5 pb-8 pt-4 lg:gap-3">
          {children}
        </List>
        <button type="button" style={side(-1)} className={`${arrow} start-0`} disabled={edges.start} aria-label={fmt(t.common.scrollBack, { name: title })} onClick={() => scroll(-1)}>
          <Icon name="left" className="size-9" />
        </button>
        <button type="button" style={side(1)} className={`${arrow} end-0`} disabled={edges.end} aria-label={fmt(t.common.scrollForward, { name: title })} onClick={() => scroll(1)}>
          <Icon name="right" className="size-9" />
        </button>
      </div>
    </section>
  );
}
