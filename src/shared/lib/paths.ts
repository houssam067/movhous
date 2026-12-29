import type { Locale } from "@/shared/i18n/config";
import type { MediaType } from "@/shared/types/title";

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

const withSlug = (id: number, name: string) => {
  const slug = slugify(name);
  return slug ? `${id}-${slug}` : String(id);
};

export const titlePath = (lang: Locale, t: { type: MediaType; id: number; title: string }) =>
  `/${lang}/${t.type}/${withSlug(t.id, t.title)}`;

export const theaterPath = (lang: Locale, t: { type: MediaType; id: number; title: string }, video?: string, at?: { season: number; episode: number } | null) =>
  `/${lang}/theater/${t.type}/${withSlug(t.id, t.title)}${at ? `/${at.season}/${at.episode}` : ""}${video ? `?v=${video}` : ""}`;

/** The number of a season in an address. Specials are season 0. */
export const parseSeason = (value: string) => (/^\d{1,4}$/.test(value) ? Number(value) : null);

/** Where a film or an episode is played in full. */
export const watchPath = (lang: Locale, t: { type: MediaType; id: number; title: string }, at?: { season: number; episode: number } | null) =>
  `/${lang}/watch/${t.type}/${withSlug(t.id, t.title)}${at ? `/${at.season}/${at.episode}` : ""}`;

export const personPath = (lang: Locale, p: { id: number; name: string }) => `/${lang}/person/${withSlug(p.id, p.name)}`;

/** Reads the leading number of "603-the-matrix". Returns null for anything else. */
export function parseId(param: string): number | null {
  const match = /^(\d{1,9})(?:-|$)/.exec(param);
  const id = match ? Number(match[1]) : 0;
  return id > 0 ? id : null;
}

export const isMediaType = (value: string | undefined): value is MediaType => value === "movie" || value === "tv";
