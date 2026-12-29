import "server-only";
import { cache } from "react";
import type { Locale } from "@/shared/i18n/config";
import { parseFilters } from "@/shared/lib/filters";
import type { MediaType, TitleSummary } from "@/shared/types/title";
import { getTitle } from "./details";
import { discover, getTopRated, getTrending } from "./lists";

const HERO_SLIDES = 5;

const canLead = (title: TitleSummary) => Boolean(title.backdrop && title.overview);
const isIn = (list: (TitleSummary | undefined)[], { type, id }: TitleSummary) => list.some((other) => other?.type === type && other.id === id);

/** The titles that open the homepage: today's trending ones, each with its place in that list. */
export const getFeatured = cache(async (lang: Locale) =>
  (await getTrending(lang, "all", "day")).results.map((title, i) => ({ ...title, place: i + 1 })).filter(canLead).slice(0, HERO_SLIDES),
);

const DAY_MS = 86_400_000;
const TRIED = 4;

/** One of TMDB's best rated films, another one each day, that has a trailer and preferably a logo. */
export const getSpotlight = cache(async (lang: Locale) => {
  const [{ results }, featured] = await Promise.all([getTopRated(lang, "movie"), getFeatured(lang).catch(() => [])]);
  const able = results.filter((title) => canLead(title) && !isIn(featured, title));
  const start = Math.floor(Date.now() / DAY_MS) % (able.length || 1);
  const turn = [...able.slice(start), ...able.slice(0, start)].slice(0, TRIED);
  const details = (await Promise.all(turn.map((title) => getTitle("movie", title.id, lang).catch(() => null)))).filter((d) => d?.videos.length);
  return details.find((d) => d?.logos.length) ?? details[0] ?? null;
});

/**
 * The title that opens a list page: the most popular one that does not open the homepage already, nor, for anime,
 * the Movies or TV Series page. When everything is taken, the first will do.
 */
export async function getLead(lang: Locale, type: MediaType, anime: boolean, results: TitleSummary[]): Promise<TitleSummary | undefined> {
  const [featured, other] = await Promise.all([
    getFeatured(lang).catch(() => []),
    anime ? discover(lang, type, parseFilters({})).then((list) => getLead(lang, type, false, list.results), () => undefined) : undefined,
  ]);
  const able = results.filter(canLead);
  return able.find((title) => !isIn([...featured, other], title)) ?? able[0];
}
