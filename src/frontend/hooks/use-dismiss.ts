"use client";

import { useEffect, type RefObject } from "react";

/** Closes an open menu or panel on Escape, on a press outside it, and when focus moves away. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: (reason: "escape" | "away") => void) {
  useEffect(() => {
    if (!open) return;
    const outside = (target: EventTarget | null) => target instanceof Node && !ref.current?.contains(target);
    const onPointer = (event: PointerEvent) => outside(event.target) && close("away");
    const onFocus = (event: FocusEvent) => outside(event.target) && close("away");
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close("escape");
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, open, close]);
}
