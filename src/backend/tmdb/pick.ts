import "server-only";
import { MOODS, type MoodId } from "@/shared/config/moods";
import type { Locale } from "@/shared/i18n/config";
import type { MediaType, TitleDetails, TitleSummary } from "@/shared/types/title";
import { getTitle } from "./details";
import { discoverRaw, fitsMood, moodParams, resolveKeywords } from "./lists";

export interface PickRequest {
  lang: Locale;
  type: MediaType;
  mood: MoodId | null;
  genre: number | null;
  minRating: number | null;
  maxRuntime: number | null;
  /** Ids already shown, so "Try another" never repeats one. */
  exclude: number[];
}

export interface PickResult {
  title: Omit<TitleDetails, "similar" | "recommended" | "cast" | "crew" | "seasons" | "videos">;
  hasTrailer: boolean;
  /** Everything the explanation is built from comes from the title's own TMDB data. */
  reasons: { moodGenres: string[]; chosenGenre: string | null; keywords: string[] };
  /** null when the count is not known exactly. */
  matches: number | null;
}

export type PickOutcome = { status: "found"; pick: PickResult } | { status: "none" } | { status: "exhausted" };

/** Popularity order is used, so the first pages hold titles people are likely to find. */
const MAX_PAGES = 10;

function shuffled<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function pickTitle(request: PickRequest, random: () => number = Math.random): Promise<PickOutcome> {
  const { lang, type, mood, genre, minRating, maxRuntime } = request;
  const recipe = mood ? MOODS[mood][type] : null;
  const keywords = await resolveKeywords(recipe?.keywords);
  const params = moodParams(recipe, keywords.map((k) => k.id), { genre, minRating, maxRuntime });

  const firstPage = await discoverRaw(lang, type, params, 1);
  const pageCount = Math.min(firstPage.totalPages, MAX_PAGES);
  const pages = shuffled(Array.from({ length: pageCount }, (_, i) => i + 1), random);
  const excluded = new Set(request.exclude);
  let sawMatch = false;

  // A genre outside the mood is checked title by title, so TMDB's total would be too high.
  const countIsExact = !recipe || genre === null || recipe.genres.includes(genre);

  // The loop ends at the first match. It only reaches the last page when nothing fits.
  for (const page of pages) {
    const { results } = page === 1 ? firstPage : await discoverRaw(lang, type, params, page);
    const matching = results.filter((t: TitleSummary) => fitsMood(recipe, t));
    sawMatch ||= matching.length > 0;

    for (const candidate of shuffled(matching.filter((t) => !excluded.has(t.id)), random)) {
      const details = await getTitle(type, candidate.id, lang);
      if (!details) continue;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { similar, recommended, cast, crew, seasons, videos, ...title } = details;
      const wanted = new Set(keywords.map((k) => k.name.toLowerCase()));
      return {
        status: "found",
        pick: {
          title,
          hasTrailer: videos.length > 0,
          reasons: {
            moodGenres: recipe ? details.genres.filter((g) => recipe.genres.includes(g.id)).map((g) => g.name) : [],
            chosenGenre: details.genres.find((g) => g.id === genre)?.name ?? null,
            keywords: details.keywords.filter((k) => wanted.has(k.toLowerCase())).slice(0, 3),
          },
          matches: countIsExact ? firstPage.totalResults : null,
        },
      };
    }
  }
  return { status: sawMatch ? "exhausted" : "none" };
}
