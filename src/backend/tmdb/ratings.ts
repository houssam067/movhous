import "server-only";
import { cache } from "react";
import { tmdbLanguage, type Locale } from "@/shared/i18n/config";
import { averageOf, bestOf, worthShowing, type RatedEpisode, type RatedSeason, type RatingsMap } from "@/shared/lib/ratings";
import type { SeasonSummary } from "@/shared/types/title";
import { tmdb } from "./client";
import { getTitle } from "./details";
import { ratingOf } from "./normalize";
import type { RawEpisode, RawSeason } from "./raw";

/** TMDB's limit for append_to_response. */
const MAX_SEASONS = 20;
/** Every episode comes with its guests and crew, and Next.js does not cache an answer above 2 MB. */
const MAX_EPISODES = 100;

type SeasonAnswer = Record<`season/${number}`, (RawSeason & { episodes?: RawEpisode[] }) | undefined>;

/** Seasons that are asked for together. */
export function groupSeasons(seasons: Pick<SeasonSummary, "number" | "episodeCount">[]): number[][] {
  const groups: { numbers: number[]; episodes: number }[] = [];
  for (const { number, episodeCount } of seasons) {
    const last = groups.at(-1);
    if (last && last.numbers.length < MAX_SEASONS && last.episodes + episodeCount <= MAX_EPISODES) {
      last.numbers.push(number);
      last.episodes += episodeCount;
    } else {
      groups.push({ numbers: [number], episodes: episodeCount });
    }
  }
  return groups.map((g) => g.numbers);
}

export function toRated(raw: RawEpisode, today: string): RatedEpisode {
  const rating = ratingOf(raw.vote_average, raw.vote_count);
  const date = raw.air_date || null;
  // Without a date, votes are the only sign that it has aired.
  const aired = date ? date <= today : rating !== null;
  return { number: raw.episode_number, name: raw.name ?? "", date, rating: aired ? rating : null, votes: aired ? (raw.vote_count ?? 0) : 0, aired };
}

/** The ratings of every episode, without specials. Null when TMDB has no such series or too few of its episodes have a rating. */
export const getRatings = cache(async (id: number, lang: Locale): Promise<RatingsMap | null> => {
  const title = await getTitle("tv", id, lang);
  const known = (title?.seasons ?? []).filter((s) => s.number > 0 && s.episodeCount > 0).sort((a, b) => a.number - b.number);
  if (!known.length) return null;
  const answers = await Promise.all(
    groupSeasons(known).map((numbers) => tmdb<SeasonAnswer>(`/tv/${id}`, { language: tmdbLanguage[lang], append_to_response: numbers.map((n) => `season/${n}`).join(",") })),
  );
  const found: SeasonAnswer = Object.assign({}, ...answers);
  const today = new Date().toISOString().slice(0, 10);
  const seasons = known.flatMap(({ number }): RatedSeason[] => {
    const episodes = (found[`season/${number}`]?.episodes ?? []).map((e) => toRated(e, today)).sort((a, b) => a.number - b.number);
    return episodes.length ? [{ number, average: averageOf(episodes), episodes }] : [];
  });
  if (!worthShowing(seasons)) return null;
  return { seasons, total: seasons.length, ...bestOf(seasons) };
});
