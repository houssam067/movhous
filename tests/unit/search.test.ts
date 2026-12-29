import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseSearchFilters, type SearchFilters } from "@/shared/lib/filters";
import { filterTitles } from "@/shared/lib/search-filters";
import { tmdb } from "@/backend/tmdb/client";
import { bestKnown } from "@/backend/tmdb/normalize";
import { search } from "@/backend/tmdb/search";
import type { FilmographyEntry, SearchResult } from "@/shared/types/title";

vi.mock("@/backend/tmdb/client", async (original) => ({ ...(await original<object>()), tmdb: vi.fn() }));
const mocked = vi.mocked(tmdb);
beforeEach(() => void mocked.mockReset());

const none: SearchFilters = { genre: null, year: null, minRating: null, language: null, sort: "relevance" };
const title = (id: number, patch = {}) => ({ type: "movie", id, rating: 7, votes: 500, popularity: id, year: 2000, date: `20${10 + id}-01-01`, genreIds: [18], originalLanguage: "en", ...patch }) as SearchResult;
const ids = (list: { id: number }[]) => list.map((t) => t.id);

describe("search filters", () => {
  it("combine, and leave people out", () => {
    const list = [title(1), title(2, { genreIds: [27] }), title(3, { originalLanguage: "fr" }), title(4, { rating: null }), title(5, { year: 1999 }), { type: "person", id: 6 } as SearchResult];
    expect(ids(filterTitles(list, none))).toEqual([1, 2, 3, 4, 5]);
    expect(ids(filterTitles(list, { ...none, genre: 18, minRating: 6, language: "en", year: 2000 }))).toEqual([1]);
  });

  it("sort, with barely rated titles after the others", () => {
    const list = [title(1, { rating: 10, votes: 2 }), title(2, { rating: 8 }), title(3, { rating: 9, date: null })];
    expect(ids(filterTitles(list, { ...none, sort: "rating" }))).toEqual([3, 2, 1]);
    expect(ids(filterTitles(list, { ...none, sort: "popularity" }))).toEqual([3, 2, 1]);
    expect(ids(filterTitles(list, { ...none, sort: "date" }))).toEqual([2, 1, 3]);
  });

  it("read only valid values from the address", () => {
    expect(parseSearchFilters({ genre: "18", rating: "7", language: "fr", sort: "date" })).toEqual({ genre: 18, year: null, minRating: 7, language: "fr", sort: "date" });
    expect(parseSearchFilters({ genre: "18,27", sort: "drop" })).toEqual(none);
  });
});

describe("search", () => {
  const people = (department: string, page: number) => ({ page, total_pages: 9, total_results: 180, results: [{ id: page, name: `P${page}`, known_for_department: department }] });

  it("asks TMDB once when TMDB can do the work", async () => {
    mocked.mockResolvedValue({ page: 1, total_pages: 9, total_results: 180, results: [] });
    const answer = await search("en", "x", "movie", { filters: { ...none, year: 1999 }, page: 4 });
    expect(mocked.mock.calls).toEqual([["/search/movie", expect.objectContaining({ primary_release_year: 1999, page: 4 }), expect.anything()]]);
    expect(answer.scanned).toBeNull();
  });

  it("splits people by their main job and says how far it looked", async () => {
    mocked.mockImplementation(async (_path, params) => people(params!.page === 2 ? "Directing" : "Acting", Number(params!.page)));
    const answer = await search("en", "x", "director");
    expect(ids(answer.results)).toEqual([2]);
    expect(answer).toMatchObject({ totalResults: 1, totalPages: 1, scanned: 100 });
    expect(mocked).toHaveBeenCalledTimes(5);
    mocked.mockClear();
    await search("en", "x", "actor", { depth: 2 });
    expect(mocked).toHaveBeenCalledTimes(2);
  });
});

it("best known titles go by votes and skip appearances as oneself", () => {
  const credit = (id: number, votes: number, role: string, poster: string | null = "/p.jpg") => ({ id, votes, role, poster }) as FilmographyEntry;
  expect(ids(bestKnown([credit(1, 10, "Ana"), credit(2, 900, "Self - Guest"), credit(3, 90, "Selfridge"), credit(4, 500, "Bo", null)]))).toEqual([3, 1]);
});
