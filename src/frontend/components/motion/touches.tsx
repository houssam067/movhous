"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cssEase, prefersReducedMotion, TIME } from "@/frontend/lib/motion";
import { wayTo } from "@/frontend/lib/way";

const PRESSABLE = "a[href], button, label, summary, select, input, [role=button], [role=tab]";
/** Longer than any page takes to slide in. */
const WAY_MS = 1200;

/** A ring where something was pressed. It is a popover, so that it lies over an open window too. */
function ring(x: number, y: number) {
  const el = document.createElement("span");
  el.className = "tap-ring";
  el.setAttribute("aria-hidden", "true");
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  if ("popover" in el) el.popover = "manual";
  document.body.append(el);
  el.showPopover?.();
  const gone = () => el.remove();
  el.animate([{ transform: "translate(-50%, -50%) scale(0.25)", opacity: 0.9 }, { transform: "translate(-50%, -50%) scale(1)", opacity: 0 }], { duration: TIME.window, easing: cssEase("settle") }).finished.then(gone, gone);
}

/** What every press on the site answers with: a ring at the finger, and pages that slide the way the link points. Draws nothing. */
export function Touches() {
  const pathname = usePathname();

  useEffect(() => {
    const press = (event: PointerEvent) => {
      const on = (event.target as Element | null)?.closest?.(PRESSABLE);
      if (event.button !== 0 || !on || on.closest(".player") || on.matches(":disabled, [aria-disabled=true]") || prefersReducedMotion()) return;
      ring(event.clientX, event.clientY);
    };
    const follow = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!link || link.origin !== location.origin || link.pathname === location.pathname) return;
      document.documentElement.dataset.way = wayTo(location.pathname, link.pathname) < 0 ? "back" : "on";
    };
    document.addEventListener("pointerdown", press, { capture: true, passive: true });
    document.addEventListener("click", follow, { capture: true });
    return () => {
      document.removeEventListener("pointerdown", press, { capture: true });
      document.removeEventListener("click", follow, { capture: true });
    };
  }, []);

  // The next page may be opened by something other than a link.
  useEffect(() => {
    const timer = setTimeout(() => delete document.documentElement.dataset.way, WAY_MS);
    return () => clearTimeout(timer);
  }, [pathname]);
  return null;
}
