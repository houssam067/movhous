"use client";

import { useState, type ReactNode } from "react";
import type { MediaType } from "@/shared/types/title";
import { Scene } from "./scene";

/**
 * The scene of a details window. A scene may exist once, so when the page underneath already shows this title,
 * as the homepage does after "More info", that one keeps the role. The window only opens in the browser.
 */
export function WindowScene({ type, id, children }: { type: MediaType; id: number; children: ReactNode }) {
  const [taken] = useState(() => typeof document !== "undefined" && document.querySelector(`[data-scene="${type}-${id}"]`) !== null);
  return taken ? children : <Scene type={type} id={id}>{children}</Scene>;
}
