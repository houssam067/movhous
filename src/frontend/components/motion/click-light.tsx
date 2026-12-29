"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import { cssEase, prefersReducedMotion, TIME } from "@/frontend/lib/motion";

/** How long the light stays after the last press. */
const REST_MS = 2600;

/** A spotlight that comes on where someone presses, glides to the next press, and goes out again. */
export function ClickLight({ className = "", children }: { className?: string; children: ReactNode }) {
  const light = useRef<HTMLSpanElement>(null);
  const place = useRef<string | null>(null);
  const showing = useRef<Animation | null>(null);

  const shine = (event: PointerEvent<HTMLDivElement>) => {
    const el = light.current;
    if (!el || event.button !== 0 || prefersReducedMotion()) return;
    const box = event.currentTarget.getBoundingClientRect();
    const to = `translate(${event.clientX - box.left}px, ${event.clientY - box.top}px)`;
    // Where it is at this moment, also when it is still on its way.
    const lit = Number(getComputedStyle(el).opacity) > 0.05;
    const from = lit && place.current ? getComputedStyle(el).transform : `${to} scale(0.35)`;
    const opacity = lit ? Number(getComputedStyle(el).opacity) : 0;
    place.current = to;
    showing.current?.cancel();
    const total = TIME.window + REST_MS;
    showing.current = el.animate(
      [
        { transform: from, opacity, easing: cssEase("settle") },
        { transform: `${to} scale(1)`, opacity: 1, offset: TIME.window / total },
        { transform: `${to} scale(1)`, opacity: 1, offset: 0.75, easing: "ease-out" },
        { transform: `${to} scale(1)`, opacity: 0 },
      ],
      { duration: total },
    );
  };

  return (
    <div className={`relative isolate ${className}`} onPointerDownCapture={shine}>
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] overflow-hidden rounded-[inherit]"><span ref={light} className="click-light" /></span>
      {children}
    </div>
  );
}
