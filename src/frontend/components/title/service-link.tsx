"use client";

import { button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { saveCountry, useCountry } from "@/frontend/hooks/use-country";
import { useHydrated } from "@/frontend/hooks/use-stored-value";
import { intlTag } from "@/shared/i18n/config";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { bestOffer } from "@/shared/lib/watch";
import type { MediaType, WatchInfo } from "@/shared/types/title";

interface Props {
  title: { type: MediaType; id: number; title: string };
  watch: WatchInfo;
  className?: string;
}

/** The Watch button of a title that a service carries: one press opens that service. Nothing when none does in the visitor's country. */
export function ServiceLink({ title, watch, className }: Props) {
  const { t } = useI18n();
  const offer = bestOffer(watch, { type: title.type, id: title.id, name: title.title }, useCountry());
  if (!offer) return null;
  return (
    <a href={offer.url} target="_blank" rel="noopener" className={button("primary", className)}>
      <Icon name="play" />
      <span className="min-w-0 truncate">{offer.service ? fmt(t.watch.on, { service: offer.service }) : t.watch.options}</span>
      <span className="sr-only">{t.watch.newTab}</span>
    </a>
  );
}

/** Under the button: the country it is for, which can be changed, and where the data comes from. TMDB asks for that credit. */
export function ServiceNote({ watch, className = "" }: { watch: WatchInfo; className?: string }) {
  const { lang, t } = useI18n();
  const usual = useCountry();
  /** A choice made before the page can react would be lost. */
  const ready = useHydrated();
  if (!watch.countries.length) return null;
  const known = watch.countries.find((c) => c.code === usual);
  const options = watch.countries.map((c) => ({ code: c.code, name: c.name }));
  // Only a visitor's own region can be missing from the list, and that is only known in the browser.
  if (!known) options.unshift({ code: usual, name: new Intl.DisplayNames([intlTag[lang]], { type: "region" }).of(usual) ?? usual });
  const none = !known || !Object.keys(known.offers).length;
  return (
    <p className={`flex flex-wrap items-center gap-x-2 text-sm text-snow/75 ${className}`}>
      <label className="relative inline-flex min-h-11 items-center gap-1.5">
        <span className={none ? "" : "sr-only"} aria-live="polite">{none ? t.watch.none : t.watch.country}</span>
        <select
          aria-label={t.watch.country}
          value={usual}
          disabled={!ready}
          onChange={(event) => saveCountry(event.target.value)}
          className="field-sizing-content h-11 max-w-48 cursor-pointer appearance-none truncate bg-transparent pe-5 font-semibold text-snow underline underline-offset-4 pointer-coarse:text-base [&>option]:bg-raise [&>option]:text-snow"
        >
          {options.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
        <Icon name="down" className="pointer-events-none absolute end-0 size-4" />
      </label>
      <span>{t.watch.source}</span>
    </p>
  );
}
