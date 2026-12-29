import type { Locale } from "@/shared/i18n/config";
import type { MediaType, WatchInfo, WatchKind } from "@/shared/types/title";

/** In the order they are shown: what a subscription covers, what costs nothing, then what is paid for once. */
export const WATCH_KINDS: readonly WatchKind[] = ["flatrate", "free", "ads", "rent", "buy"];

export const COUNTRY_KEY = "rideau:country:v1";

/** Used until the browser tells its region or the visitor chooses a country. */
export const defaultCountry: Record<Locale, string> = { en: "US", ar: "SA" };

export const isCountry = (value: unknown): value is string => typeof value === "string" && /^[A-Z]{2}$/.test(value);

/** Empty when nothing usable was saved. */
export function parseCountry(raw: string | null): string {
  if (!raw) return "";
  try {
    const value: unknown = JSON.parse(raw);
    return isCountry(value) ? value : "";
  } catch {
    return "";
  }
}

/** The region of the first language tag that has one: "FR" for ["fr", "fr-FR"]. Nothing is located. */
export function regionOf(languages: readonly string[]): string {
  for (const tag of languages) {
    try {
      const { region } = new Intl.Locale(tag);
      if (isCountry(region)) return region;
    } catch {
      // Not a valid language tag.
    }
  }
  return "";
}

/** TMDB's page with the links and prices of one country. TMDB does not give direct links to the services. */
export const tmdbWatchUrl = (t: { type: MediaType; id: number }, country: string) => `https://www.themoviedb.org/${t.type}/${t.id}/watch?locale=${country}`;

/** Services whose own search can be opened for a title, by TMDB's number. q is the title, country a lower-case code. */
const SEARCH: Record<number, (q: string, country: string) => string> = {
  2: (q, country) => `https://tv.apple.com/${country}/search?term=${q}`,
  3: (q, country) => `https://play.google.com/store/search?q=${q}&c=movies&gl=${country}`,
  8: (q) => `https://www.netflix.com/search?q=${q}`,
  9: (q) => `https://www.primevideo.com/search?phrase=${q}`,
  11: (q) => `https://mubi.com/en/search/films?query=${q}`,
  192: (q) => `https://www.youtube.com/results?search_query=${q}`,
  212: (q) => `https://www.hoopladigital.com/search?q=${q}`,
  234: (q) => `https://www.arte.tv/fr/search/?q=${q}`,
  283: (q) => `https://www.crunchyroll.com/search?q=${q}`,
  538: (q) => `https://watch.plex.tv/search?q=${q}`,
};
/** The same service under another number: shops, versions with ads and other countries. */
const SAME: Record<number, number> = { 10: 9, 119: 9, 613: 9, 2100: 9, 350: 2, 175: 8, 1796: 8, 188: 192, 235: 192 };

/** Where a press on a service leads: its own search for the title, or TMDB's page with the links when it has none we can use. */
export function serviceUrl(provider: number, title: { type: MediaType; id: number; name: string }, country: string): string {
  const search = SEARCH[SAME[provider] ?? provider];
  return search ? search(encodeURIComponent(title.name), country.toLowerCase()) : tmdbWatchUrl(title, country);
}

/**
 * The service behind the Watch button: what a subscription covers, then what costs nothing, then rent, then sale.
 * One whose own search can be opened goes first. Without any of those it is TMDB's page with all the links, and no name.
 */
export function bestOffer(watch: WatchInfo, title: { type: MediaType; id: number; name: string }, country: string): { service: string | null; url: string } | null {
  const offers = watch.countries.find((c) => c.code === country)?.offers;
  const listed = WATCH_KINDS.flatMap((kind) => offers?.[kind] ?? []);
  if (!listed.length) return null;
  const direct = listed.find((provider) => SEARCH[SAME[provider] ?? provider]);
  return direct === undefined
    ? { service: null, url: tmdbWatchUrl(title, country) }
    : { service: watch.providers[direct].name, url: serviceUrl(direct, title, country) };
}
