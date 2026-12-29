"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";

/** Below this width menus and windows are sheets that stand on the bottom edge. The same as Tailwind's "md". */
export const PHONE = "(width < 48rem)";

/** Released further down than this share of its height, or this fast (pixels per millisecond), a sheet closes. */
const FAR = 0.25;
const FAST = 0.5;
/** Movement before it is clear whether a finger pulls the sheet or does something else. */
const SLACK = 4;

/** The nearest part around the finger that scrolls up and down by itself. */
function scrollerOf(target: Element, root: Element) {
  for (let el: Element | null = target; el; el = el === root ? null : el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}

/**
 * Pulls a sheet down with a finger. It follows only while its content is at the top, so scrolling inside keeps working.
 * `surface` is what moves. `close` gets the sheet where the finger left it and takes it away from there.
 */
export function useSheetDrag(dialog: RefObject<HTMLElement | null>, surface: RefObject<HTMLElement | null>, close: () => void) {
  const leave = useEffectEvent(close);
  useEffect(() => {
    const root = dialog.current;
    if (!root) return;
    let from: { x: number; y: number; scroller: Element | null } | null = null;
    let pulling = false;
    let last = { y: 0, at: 0, speed: 0 };

    const start = (event: TouchEvent) => {
      const target = event.target as Element;
      from = null;
      if (event.touches.length !== 1 || !window.matchMedia(PHONE).matches || target.closest("input, select, textarea")) return;
      const { clientX: x, clientY: y } = event.touches[0];
      from = { x, y, scroller: scrollerOf(target, root) };
      last = { y, at: event.timeStamp, speed: 0 };
      pulling = false;
    };
    const move = (event: TouchEvent) => {
      const el = surface.current;
      if (!from || !el) return;
      const { clientX: x, clientY: y } = event.touches[0];
      const down = y - from.y;
      if (!pulling) {
        const across = Math.abs(x - from.x);
        if (Math.max(Math.abs(down), across) < SLACK) return;
        if (down <= across || (from.scroller?.scrollTop ?? 0) > 0) return void (from = null);
        pulling = true;
        from.y = y;
        el.style.transition = "none";
      }
      event.preventDefault();
      last = { y, at: event.timeStamp, speed: (y - last.y) / Math.max(1, event.timeStamp - last.at) };
      el.style.translate = `0 ${Math.max(0, y - from.y)}px`;
    };
    const end = (event: TouchEvent) => {
      const el = surface.current;
      if (!from || !pulling || !el) return;
      const by = last.y - from.y;
      // A finger that stopped before it was lifted did not throw the sheet.
      const thrown = last.speed > FAST && event.timeStamp - last.at < 80;
      from = null;
      pulling = false;
      el.style.transition = "";
      if (event.type === "touchend" && by > 0 && (thrown || by > el.offsetHeight * FAR || by > 220)) return leave();
      el.style.translate = "";
      el.animate([{ translate: `0 ${Math.max(0, by)}px` }, { translate: "0 0" }], { duration: 200, easing: "ease-out" });
    };
    root.addEventListener("touchstart", start, { passive: true });
    root.addEventListener("touchmove", move, { passive: false });
    root.addEventListener("touchend", end);
    root.addEventListener("touchcancel", end);
    return () => {
      root.removeEventListener("touchstart", start);
      root.removeEventListener("touchmove", move);
      root.removeEventListener("touchend", end);
      root.removeEventListener("touchcancel", end);
    };
  }, [dialog, surface]);
}
