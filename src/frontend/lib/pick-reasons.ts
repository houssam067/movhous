import type { Dictionary } from "@/shared/i18n/en";
import { intlTag, type Locale } from "@/shared/i18n/config";
import { fmt, formatNumber, formatRating, formatRuntime, plural } from "@/shared/i18n/format";
import type { MoodId } from "@/shared/config/moods";
import type { PickResult } from "@/backend/tmdb/pick";

export interface PickSettings {
  mood: MoodId | null;
  minRating: number | null;
  maxRuntime: number | null;
}

/** Explains a pick with facts from the title's own TMDB data and the visitor's settings. */
export function pickReasons(pick: PickResult, settings: PickSettings, lang: Locale, t: Dictionary): string[] {
  const { title, reasons, matches } = pick;
  const r = t.pick.reasons;
  const list = new Intl.ListFormat(intlTag[lang], { type: "conjunction" });
  const lines: string[] = [];
  if (settings.mood && reasons.moodGenres.length) lines.push(fmt(r.mood, { mood: t.moods.names[settings.mood][0], genres: list.format(reasons.moodGenres) }));
  if (reasons.chosenGenre) lines.push(fmt(r.genre, { genre: reasons.chosenGenre }));
  if (reasons.keywords.length) lines.push(fmt(r.keywords, { keywords: list.format(reasons.keywords.map((k) => (({ en: `“${k}”`, ar: `«\u2068${k}\u2069»` })[lang]))) }));
  if (title.rating !== null) {
    lines.push(fmt(settings.minRating ? r.ratingMin : r.rating, {
      rating: formatRating(lang, title.rating),
      votes: formatNumber(lang, title.votes),
      min: settings.minRating ?? "",
    }));
  }
  if (title.runtime) {
    lines.push(fmt(settings.maxRuntime && title.runtime <= settings.maxRuntime ? r.runtime : r.runtimeOnly, {
      runtime: formatRuntime(lang, title.runtime),
      max: settings.maxRuntime ? formatRuntime(lang, settings.maxRuntime) : "",
    }));
  }
  if (matches !== null) lines.push(plural(lang, matches, r.matches));
  return lines;
}
