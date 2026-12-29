export const SORTS = ["popularity", "rating", "date"] as const;
export type Sort = (typeof SORTS)[number];

/** TMDB returns search results by relevance, which it does not explain or expose as a number. */
export const SEARCH_SORTS = ["relevance", ...SORTS] as const;

export interface SearchFilters {
  genre: number | null;
  year: number | null;
  minRating: number | null;
  language: string | null;
  sort: (typeof SEARCH_SORTS)[number];
}

export interface DiscoverFilters {
  genre: number | null;
  year: number | null;
  minRating: number | null;
  language: string | null;
  maxRuntime: number | null;
  sort: Sort;
  page: number;
}

export type SearchParams = Record<string, string | string[] | undefined>;

export const RATING_OPTIONS = [5, 6, 7, 8, 9];
export const RUNTIME_OPTIONS = [30, 60, 90, 120, 150, 180];
/** Original languages offered in the filter. The names come from the browser's own language data. */
export const LANGUAGE_OPTIONS = ["en", "fr", "ar", "de", "es", "hi", "it", "ja", "ko", "pt", "ru", "sv", "tr", "zh"];
export const FIRST_YEAR = 1900;

export const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

/** Parses a whole number and rejects anything outside the range, so nothing unchecked reaches TMDB. */
export function intParam(value: string | string[] | undefined | null, min: number, max: number): number | null {
  const text = first(value ?? undefined);
  if (!text || !/^\d{1,9}$/.test(text)) return null;
  const n = Number(text);
  return n >= min && n <= max ? n : null;
}

export const pageParam = (value: string | string[] | undefined) => intParam(value, 1, 500) ?? 1;

export function parseSearchFilters(params: SearchParams): SearchFilters {
  const { genre, year, minRating, language } = parseFilters(params);
  const sort = first(params.sort);
  return { genre, year, minRating, language, sort: SEARCH_SORTS.find((s) => s === sort) ?? "relevance" };
}

export function parseFilters(params: SearchParams): DiscoverFilters {
  const language = first(params.language);
  const sort = first(params.sort);
  return {
    genre: intParam(params.genre, 1, 99_999),
    year: intParam(params.year, FIRST_YEAR, new Date().getFullYear() + 5),
    minRating: intParam(params.rating, 1, 10),
    language: language && /^[a-z]{2}$/.test(language) ? language : null,
    maxRuntime: intParam(params.runtime, 1, 600),
    sort: SORTS.find((s) => s === sort) ?? "popularity",
    page: pageParam(params.page),
  };
}
