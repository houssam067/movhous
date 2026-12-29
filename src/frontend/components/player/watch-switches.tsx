"use client";

import { Switch } from "@/frontend/components/ui/switch";
import { savePlayerSettings, usePlayerSettings } from "@/frontend/hooks/use-watching";
import { useI18n } from "@/frontend/i18n/provider";

/** The switches of a series, in the bar under the player. */
export function WatchSwitches({ autoplay }: { /** Our own player and the trailers can go on by themselves. */ autoplay: boolean }) {
  const { t } = useI18n();
  const settings = usePlayerSettings();
  return (
    <div className="grid grid-cols-2 gap-3 max-sm:w-full sm:flex sm:flex-wrap">
      <Switch paired icon="hidden" label={t.film.spoilerMode} on={settings.spoilerMode} onChange={(spoilerMode) => savePlayerSettings({ spoilerMode })} />
      {autoplay && <Switch paired icon="nextItem" label={t.film.autoplaySwitch} on={settings.autoplayNext} onChange={(autoplayNext) => savePlayerSettings({ autoplayNext })} />}
    </div>
  );
}