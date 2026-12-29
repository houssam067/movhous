import "server-only";
import { tmdbLanguage, type Locale } from "@/shared/i18n/config";
import { airedBetween, dayOf, type NewsEpisode, type ShowNews } from "@/shared/lib/follows";
import { tmdb } from "./client";
import { getSeason } from "./details";
import type { RawDetails } from "./raw";

type RawAired = RawDetails["next_episode_to_air"];
const toNews = (e: RawAired): NewsEpisode | null => (e?.air_date && e.season_number !== undefined && e.episode_number ? { season: e.season_number, number: e.episode_number, name: e.name ?? "", date: e.air_date } : null);

/**
 * What came out of one series since a day, and what comes next. Only dates TMDB gives, none are guessed. The seasons
 * are looked up only when something is new. Every answer of TMDB is kept for an hour by the client.
 */
export async function getShowNews(id: number, since: string, lang: Locale, today = dayOf(Date.now())): Promise<ShowNews> {
  const raw = await tmdb<RawDetails>(`/tv/${id}`, { language: tmdbLanguage[lang] });
  const known = [raw.last_episode_to_air, raw.next_episode_to_air].map(toNews).filter((e) => e !== null);
  const next = known.find((e) => e.date > today) ?? null;
  const latest = airedBetween(known, since, today)[0];
  if (!latest) return { id, aired: [], next };

  const episodesOf = async (season: number): Promise<NewsEpisode[]> =>
    (await getSeason(id, season, lang).catch(() => null))?.episodes.flatMap(({ number, name, date }) => (date ? [{ season, number, name, date }] : [])) ?? [];
  let all = await episodesOf(latest.season);
  // The whole season is new, so the end of the one before may be too.
  if (latest.season > 1 && all.length && all.every((e) => e.date > since)) all = [...all, ...(await episodesOf(latest.season - 1))];
  const listed = airedBetween(all, since, today);
  return {
    id,
    aired: listed.length ? listed : [latest],
    next: next ?? all.filter((e) => e.date > today).sort((a, b) => a.date.localeCompare(b.date) || a.number - b.number)[0] ?? null,
  };
}
