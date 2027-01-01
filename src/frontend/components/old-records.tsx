"use client";

import { useEffect } from "react";

/** Earlier versions noted the place in every title of an outside player. Nothing used it, so what is left of it goes. */
const PREFIX = "movhous:embed-progress:";

export function ForgetOldRecords() {
  useEffect(() => {
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
    } catch {}
  }, []);
  return null;
}
