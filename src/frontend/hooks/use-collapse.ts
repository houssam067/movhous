"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { cssEase, prefersReducedMotion, TIME } from "@/frontend/lib/motion";

interface Place { left: number; top: number; width: number; height: number; element: HTMLElement }

const measure = (list: HTMLElement) => new Map([...list.children].map((child) => {
  const element = child as HTMLElement;
  return [element.dataset.key!, { left: element.offsetLeft, top: element.offsetTop, width: element.offsetWidth, height: element.offsetHeight, element }] as const;
}));

/**
 * A grid whose entries leave and return without a jump: what is removed shrinks away, its neighbours glide together,
 * and what comes back opens again. The list itself changes at once; only pictures of it move. The grid needs a
 * positioned parent of its own, and every child a data-key.
 */
export function useCollapse<T extends HTMLElement>(keys: string) {
  const list = useRef<T>(null);
  const places = useRef<Map<string, Place> | null>(null);

  useLayoutEffect(() => {
    const grid = list.current;
    const before = places.current;
    if (!grid) {
      places.current = null;
      return;
    }
    const now = measure(grid);
    places.current = now;
    if (!before || prefersReducedMotion()) return;
    const top = grid.offsetParent?.getBoundingClientRect().top ?? 0;
    const seen = (place: Place) => top + place.top < window.innerHeight && top + place.top + place.height > 0;

    for (const [key, place] of now) {
      const old = before.get(key);
      if (!old) {
        if (!seen(place)) continue;
        place.element.style.animation = "none";
        place.element.animate([{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "none" }], { duration: TIME.window, easing: cssEase("spring") });
      } else if ((old.left !== place.left || old.top !== place.top) && (seen(old) || seen(place))) {
        // Added to a glide that is still under way, so that quick presses do not make anything jump.
        place.element.animate([{ transform: `translate(${old.left - place.left}px, ${old.top - place.top}px)` }, { transform: "translate(0, 0)" }], { duration: TIME.window, easing: cssEase("settle"), composite: "add" });
      }
    }
    for (const [key, old] of before) {
      if (now.has(key) || !seen(old)) continue;
      const ghost = old.element.cloneNode(true) as HTMLElement;
      const box = document.createElement("div");
      box.inert = true;
      box.setAttribute("aria-hidden", "true");
      box.style.cssText = `position:absolute;left:${old.left}px;top:${old.top}px;width:${old.width}px;pointer-events:none`;
      box.append(...ghost.childNodes);
      grid.parentElement!.append(box);
      const gone = () => box.remove();
      box.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.5)" }], { duration: TIME.card, easing: cssEase("leave"), fill: "forwards" }).finished.then(gone, gone);
    }
  }, [keys]);

  // Another width of the window puts everything elsewhere, which is not a movement.
  useEffect(() => {
    const grid = list.current;
    if (!grid) return;
    const observer = new ResizeObserver(() => { places.current = measure(grid); });
    observer.observe(grid);
    return () => observer.disconnect();
  }, [keys]);
  return list;
}
