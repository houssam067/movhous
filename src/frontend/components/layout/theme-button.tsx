"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/frontend/i18n/provider";
import { switchTheme, themeStore } from "@/frontend/lib/theme";

/** A line in a menu that names the mode a press leads to. */
export function ThemeButton({ className }: { className: string }) {
  const { t } = useI18n();
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.get, themeStore.getServer);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" data-mode={next} className={`flex min-h-11 w-full items-center rounded-md font-semibold transition-colors hover:bg-raise ${className}`} onClick={() => switchTheme(next)}>
      {next === "light" ? t.nav.toLight : t.nav.toDark}
    </button>
  );
}
