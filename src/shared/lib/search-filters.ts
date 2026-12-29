import type { SearchFilters } from "./filters";
import type { PersonSummary, SearchResult, TitleSummary } from "@/shared/types/title";

/** Below this many votes a score says little, so those titles follow the others when sorting by rating. */
export const FEW_VOTES = 50;

const byRating = (a: TitleSummary, b: TitleSummary) =>
  Number(b.votes >= FEW_VOTES) - Number(a.votes >= FEW_VOTES) || (b.rating ?? 0) - (a.rating ?? 0);

const COMPARE: Record<Exclude<SearchFilters["sort"], "relevance">, (a: TitleSummary, b: TitleSummary) => number> = {
  popularity: (a, b) => b.popularity - a.popularity,
  rating: byRating,
  // Titles without a date come last.
  date: (a, b) => (b.date ?? "").localeCompare(a.date ?? ""),
};

/** TMDB's search has no filters besides the year, so the rest is applied to its answers. People are left out. */
export function filterTitles(results: SearchResult[], f: SearchFilters): TitleSummary[] {
  const titles = results.filter(
    (r): r is TitleSummary =>
      r.type !== "person" &&
      (!f.genre || r.genreIds.includes(f.genre)) &&
      (!f.year || r.year === f.year) &&
      (!f.minRating || (r.rating ?? 0) >= f.minRating) &&
      (!f.language || r.originalLanguage === f.language),
  );
  return f.sort === "relevance" ? titles : titles.sort(COMPARE[f.sort]);
}

/** TMDB records one main job per person. */
const DEPARTMENT = { actor: "Acting", director: "Directing" } as const;

export const filterPeople = (results: SearchResult[], job: keyof typeof DEPARTMENT): PersonSummary[] =>
  results.filter((r): r is PersonSummary => r.type === "person" && r.department === DEPARTMENT[job]);
