import "server-only";
import { tmdbLanguage, type Locale } from "@/shared/i18n/config";
import { episodeOn, weekDays } from "@/shared/lib/calendar";
import type { MediaType, TitleSummary } from "@/shared/types/title";
import { tmdb } from "./client";
import { getReleasedOn } from "./lists";
import type { RawDetails } from "./raw";

/** How many titles of a day are shown at first. Only for these series is the episode looked up. */
export const FIRST_SHOWN = 6;

export interface Premiere {
  title: TitleSummary;
  /** Only when TMDB names an episode with exactly this date. */
  episode: { season: number; number: number } | null;
}

export interface PremiereDay {
  day: string;
  /** null when this day could not be loaded. */
  premieres: Premiere[] | null;
}

async function getDay(lang: Locale, day: string, types: MediaType[]): Promise<Premiere[]> {
  const lists = await Promise.all(types.map((type) => getReleasedOn(lang, type, day)));
  // A title without artwork is kept, but it does not take the place of a poster.
  const titles = lists.flatMap((l) => l.results).toSorted((a, b) => Number(!a.poster) - Number(!b.poster) || b.popularity - a.popularity);
  return Promise.all(
    titles.map(async (title, i) => {
      if (title.type === "movie" || i >= FIRST_SHOWN) return { title, episode: null };
      // Without the details the series is still right, only the episode is not named.
      const details = await tmdb<RawDetails>(`/tv/${title.id}`, { language: tmdbLanguage[lang] }).catch(() => null);
      return { title, episode: episodeOn(day, details?.next_episode_to_air, details?.last_episode_to_air) };
    }),
  );
}

/** What comes out on each day of a week. One day may fail; when all do, that is an error. */
export async function getWeek(lang: Locale, monday: string, types: MediaType[]): Promise<PremiereDay[]> {
  const days = weekDays(monday);
  const loaded = await Promise.allSettled(days.map((day) => getDay(lang, day, types)));
  const failed = loaded.find((d) => d.status === "rejected");
  if (failed && loaded.every((d) => d.status === "rejected")) throw failed.reason;
  return days.map((day, i) => {
    const d = loaded[i];
    if (d.status === "rejected") console.warn(`[tmdb] calendar ${day}: ${d.reason instanceof Error ? d.reason.message : "failed"}`);
    return { day, premieres: d.status === "fulfilled" ? d.value : null };
  });
}
