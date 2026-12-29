import { beforeEach, describe, expect, it, vi } from "vitest";
import { gemsCriteria, readGemsCriteria } from "@/shared/config/gems";
import { MOVIE_GENRE, TV_GENRE } from "@/shared/config/genres";
import { MOOD_IDS, MOODS } from "@/shared/config/moods";
import { parseFilters } from "@/shared/lib/filters";
import { tmdb } from "@/backend/tmdb/client";
import { discoverParams, getGems, moodParams, resolveKeywords } from "@/backend/tmdb/lists";
import { pickTitle, type PickRequest } from "@/backend/tmdb/pick";

vi.mock("@/backend/tmdb/client", async (original) => ({ ...(await original<object>()), tmdb: vi.fn() }));
const mocked = vi.mocked(tmdb);

const film = (id: number, patch = {}) => ({ id, title: `Film ${id}`, genre_ids: [878], vote_average: 8, vote_count: 900, popularity: 5, release_date: "2010-01-01", ...patch });
const page = (results: object[], total_pages = 1) => ({ page: 1, results, total_pages, total_results: results.length });

beforeEach(() => void mocked.mockReset());

describe("mood recipes", () => {
  it.each(MOOD_IDS)("%s uses real genres and never contradicts itself", (mood) => {
    for (const [type, valid] of [["movie", MOVIE_GENRE], ["tv", TV_GENRE]] as const) {
      const { genres, withoutGenres = [] } = MOODS[mood][type];
      const ids = Object.values(valid) as number[];
      expect(genres.length).toBeGreaterThan(0);
      expect([...genres, ...withoutGenres].every((g) => ids.includes(g))).toBe(true);
      expect(genres.some((g) => withoutGenres.includes(g))).toBe(false);
    }
  });

  it("asks for any genre, any keyword and no excluded genre", () => {
    expect(moodParams(MOODS["mind-bending"].movie, [1, 2])).toMatchObject({ with_genres: "878|9648|53", without_genres: "10751", with_keywords: "1|2", "vote_average.gte": 6.5, "vote_count.gte": 300 });
  });

  it("lets the stricter rating and runtime win", () => {
    const recipe = MOODS["comedy-night"].movie;
    expect(moodParams(recipe, [], { minRating: 8, maxRuntime: 90 })).toMatchObject({ "vote_average.gte": 8, "with_runtime.lte": 90 });
    expect(moodParams(recipe, [], { minRating: 5, maxRuntime: 180 })).toMatchObject({ "vote_average.gte": recipe.minRating, "with_runtime.lte": recipe.maxRuntime });
  });

  it("never excludes a genre the visitor chose", () => {
    expect(moodParams(MOODS["mind-bending"].movie, [], { genre: 10751 })).toMatchObject({ with_genres: 10751, without_genres: "" });
  });

  it("uses only exact keyword names", async () => {
    mocked.mockResolvedValueOnce(page([{ id: 9, name: "dream sequence" }, { id: 3, name: "Dream" }])).mockResolvedValueOnce(page([{ id: 8, name: "something else" }]));
    await expect(resolveKeywords(["dream", "missing"])).resolves.toEqual([{ id: 3, name: "Dream" }]);
  });
});

describe("hidden gems", () => {
  it("asks TMDB for the thresholds and removes popular titles", async () => {
    mocked.mockResolvedValue(page([film(1), film(2, { popularity: 80 })]));
    const { results } = await getGems("en", "movie", { genre: 18 });
    expect(results.map((t) => t.id)).toEqual([1]);
    expect(mocked.mock.calls[0][1]).toMatchObject({ "vote_average.gte": 7.5, "vote_count.gte": 300, "vote_count.lte": 4000, sort_by: "vote_average.desc", with_genres: 18 });
  });

  it("can be configured, and ignores nonsense", () => {
    vi.stubEnv("GEMS_MIN_RATING", "8");
    vi.stubEnv("GEMS_MIN_VOTES", "many");
    expect(gemsCriteria()).toMatchObject({ minRating: 8, minVotes: 300, maxPopularity: 15 });
    expect(gemsCriteria("tv").maxPopularity).toBe(40);
    vi.unstubAllEnvs();
  });

  it("takes only the visitor's values that are on offer", () => {
    const defaults = gemsCriteria();
    expect(readGemsCriteria({ rating: "8.5", popularity: "5" }, defaults)).toEqual({ ...defaults, minRating: 8.5, maxPopularity: 5 });
    expect(readGemsCriteria({ rating: "8.4", minVotes: "0", maxVotes: ["1500", "x"], popularity: "1e9" }, defaults)).toEqual(defaults);
  });
});

describe("filters", () => {
  it("reads valid values and drops the rest", () => {
    expect(parseFilters({ genre: "28", year: "1999", rating: "7", language: "fr", runtime: "120", sort: "rating", page: "3" })).toEqual({ genre: 28, year: 1999, minRating: 7, language: "fr", maxRuntime: 120, sort: "rating", page: 3 });
    expect(parseFilters({ genre: "28|12", year: "20", rating: "99", language: "../", runtime: "-1", sort: "x", page: "501" })).toEqual({ genre: null, year: null, minRating: null, language: null, maxRuntime: null, sort: "popularity", page: 1 });
  });

  it("uses the right field names for movies and series", () => {
    const filters = parseFilters({ year: "2001", sort: "date" });
    expect(discoverParams("movie", filters)).toMatchObject({ primary_release_year: 2001, sort_by: "primary_release_date.desc" });
    expect(discoverParams("tv", filters)).toMatchObject({ first_air_date_year: 2001, sort_by: "first_air_date.desc" });
  });

  it("adds a vote floor when sorting by rating", () => {
    expect(discoverParams("tv", parseFilters({}), true)).toMatchObject({ with_genres: 16, with_original_language: "ja", include_adult: false });
    expect(discoverParams("tv", parseFilters({ genre: "35", language: "en" }), true)).toMatchObject({ with_genres: "16,35", with_original_language: "ja" });
    expect(discoverParams("movie", parseFilters({ sort: "rating" }))).toMatchObject({ "vote_count.gte": 200 });
  });
});

describe("pick something for me", () => {
  const request: PickRequest = { lang: "en", type: "movie", mood: "mind-bending", genre: null, minRating: null, maxRuntime: null, exclude: [] };
  const serve = (films: ReturnType<typeof film>[], pages = 1) =>
    mocked.mockImplementation(async (path: string, params?: Record<string, unknown>) => {
      if (path === "/search/keyword") return page(params?.query === "dream" ? [{ id: 3, name: "dream" }] : []);
      if (path.startsWith("/discover")) return page(films, pages);
      const id = Number(path.split("/")[2]);
      return { ...film(id), genres: [{ id: 878, name: "Science Fiction" }], runtime: 100, keywords: { keywords: [{ name: "dream" }, { name: "whale" }] } };
    });

  it("returns a match with reasons taken from its own data", async () => {
    serve([film(1)]);
    const outcome = await pickTitle(request, () => 0);
    expect(outcome).toMatchObject({ status: "found", pick: { title: { id: 1 }, matches: 1, reasons: { moodGenres: ["Science Fiction"], keywords: ["dream"], chosenGenre: null } } });
  });

  it("does not repeat a title, and says when none are left", async () => {
    serve([film(1), film(2)]);
    await expect(pickTitle({ ...request, exclude: [1] })).resolves.toMatchObject({ pick: { title: { id: 2 } } });
    await expect(pickTitle({ ...request, exclude: [1, 2] })).resolves.toEqual({ status: "exhausted" });
  });

  it("says so when nothing matches", async () => {
    serve([]);
    await expect(pickTitle(request)).resolves.toEqual({ status: "none" });
  });

  it("keeps the mood when a genre outside it is chosen, and does not claim a count", async () => {
    serve([film(1, { genre_ids: [35] }), film(2, { genre_ids: [35, 878] })]);
    await expect(pickTitle({ ...request, genre: 35 })).resolves.toMatchObject({ pick: { title: { id: 2 }, matches: null } });
  });
});
