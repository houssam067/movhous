import "server-only";
import { tmdbLanguage, type Locale } from "@/shared/i18n/config";
import type { SearchFilters } from "@/shared/lib/filters";
import { filterPeople, filterTitles } from "@/shared/lib/search-filters";
import type { Paged, SearchResult } from "@/shared/types/title";
import { tmdb, TTL } from "./client";
import { toPaged, toPerson, toTitle } from "./normalize";
import type { RawPage, RawPerson, RawTitle } from "./raw";

export const SEARCH_TYPES = ["all", "movie", "tv", "actor", "director"] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];
export const MAX_QUERY_LENGTH = 100;
const PER_PAGE = 20;
/** How far a filtered search looks: five pages of TMDB's answers, or 100 matches. */
const SCAN_PAGES = 5;

export const cleanQuery = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);

const ENDPOINT: Record<SearchType, string> = { all: "multi", movie: "movie", tv: "tv", actor: "person", director: "person" };

async function fetchPage(lang: Locale, query: string, type: SearchType, page: number, year: number | null): Promise<Paged<SearchResult>> {
  const yearField = type === "movie" ? "primary_release_year" : type === "tv" ? "first_air_date_year" : null;
  const raw = await tmdb<RawPage<RawTitle | RawPerson>>(
    `/search/${ENDPOINT[type]}`,
    { language: tmdbLanguage[lang], query, page, include_adult: false, ...(yearField ? { [yearField]: year } : {}) },
    TTL.short,
  );
  return toPaged(raw, (results) =>
    results.flatMap((item): SearchResult[] => {
      if (ENDPOINT[type] === "person" || item.media_type === "person") return [toPerson(item as RawPerson)];
      const title = toTitle(item as RawTitle, type === "movie" || type === "tv" ? type : undefined);
      return title ? [title] : [];
    }),
  );
}

export interface SearchOptions {
  page?: number;
  filters?: SearchFilters;
  /** Pages of TMDB's answers to look through when they have to be filtered here. */
  depth?: number;
}

export interface SearchAnswer extends Paged<SearchResult> {
  /** Set when only the closest matches were looked through, with their number. */
  scanned: number | null;
}

/**
 * TMDB's search can narrow by year, and only for films and series. Every other filter, the order and the
 * split between actors and directors are applied here, to the closest matches.
 */
export async function search(lang: Locale, query: string, type: SearchType = "all", { page = 1, filters, depth = SCAN_PAGES }: SearchOptions = {}): Promise<SearchAnswer> {
  const job = type === "actor" || type === "director" ? type : null;
  const year = filters?.year ?? null;
  const local = job !== null || Boolean(filters && (filters.genre || filters.minRating || filters.language || filters.sort !== "relevance" || (type === "all" && year)));
  if (!local) return { ...(await fetchPage(lang, query, type, page, year)), scanned: null };

  const first = await fetchPage(lang, query, type, 1, year);
  const last = Math.min(first.totalPages, depth);
  const rest = await Promise.all(Array.from({ length: Math.max(0, last - 1) }, (_, i) => fetchPage(lang, query, type, i + 2, year)));
  const all = [first, ...rest].flatMap((p) => p.results);
  const matches: SearchResult[] = job ? filterPeople(all, job) : filterTitles(all, filters!);
  return {
    page,
    totalPages: Math.ceil(matches.length / PER_PAGE),
    totalResults: matches.length,
    results: matches.slice((page - 1) * PER_PAGE, page * PER_PAGE),
    scanned: first.totalPages > last ? last * PER_PAGE : null,
  };
}
