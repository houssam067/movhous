import type { Locale } from "@/shared/i18n/config";
import { defaultCountry, isCountry, WATCH_KINDS } from "@/shared/lib/watch";
import type { WatchCountry, WatchInfo } from "@/shared/types/title";
import type { RawWatchProviders } from "./raw";

/**
 * TMDB repeats every service in full for each of up to 140 countries. Here each service is kept once and the
 * countries only point to it, so the whole list is small enough to send with the page.
 */
export function toWatch(raw: RawWatchProviders | undefined, lang: Locale): WatchInfo {
  const names = new Intl.DisplayNames([lang], { type: "region" });
  const providers: WatchInfo["providers"] = {};
  const countries: WatchCountry[] = [];
  for (const [code, offers] of Object.entries(raw?.results ?? {})) {
    if (!isCountry(code)) continue;
    const country: WatchCountry = { code, name: names.of(code) ?? code, offers: {} };
    for (const kind of WATCH_KINDS) {
      const list = (offers[kind] ?? []).toSorted((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999));
      if (!list.length) continue;
      for (const p of list) providers[p.provider_id] ??= { name: p.provider_name, logo: p.logo_path ?? null };
      country.offers[kind] = [...new Set(list.map((p) => p.provider_id))];
    }
    if (Object.keys(country.offers).length) countries.push(country);
  }
  // The country shown first is always in the list, even when nothing is offered there.
  const first = defaultCountry[lang];
  if (countries.length && !countries.some((c) => c.code === first)) countries.push({ code: first, name: names.of(first) ?? first, offers: {} });
  return { providers, countries: countries.sort((a, b) => a.name.localeCompare(b.name, lang)) };
}
