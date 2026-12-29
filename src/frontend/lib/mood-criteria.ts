import type { MoodRecipe } from "@/shared/config/moods";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { fmt, formatNumber, formatRating } from "@/shared/i18n/format";
import type { Genre } from "@/shared/types/title";

/** Puts the filters behind a mood into words. Only filters that were really applied are listed. */
export function describeMood(recipe: MoodRecipe, genres: Genre[], keywords: string[], lang: Locale, t: Dictionary): string[] {
  const names = (ids: number[] = []) => ids.flatMap((id) => genres.find((g) => g.id === id)?.name ?? []).join(t.common.comma);
  const without = names(recipe.withoutGenres);
  return [
    fmt(t.moods.anyOf, { list: names(recipe.genres) }),
    keywords.length ? fmt(t.moods.withKeywords, { list: keywords.join(t.common.comma) }) : "",
    without && fmt(t.moods.without, { list: without }),
    fmt(t.moods.minRating, { n: formatRating(lang, recipe.minRating) }),
    fmt(t.moods.minVotes, { n: formatNumber(lang, recipe.minVotes) }),
    recipe.minRuntime ? fmt(t.moods.minRuntime, { n: recipe.minRuntime }) : "",
    recipe.maxRuntime ? fmt(t.moods.maxRuntime, { n: recipe.maxRuntime }) : "",
  ].filter(Boolean);
}
