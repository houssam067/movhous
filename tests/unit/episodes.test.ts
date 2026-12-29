import { beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/shared/i18n/en";
import { ar } from "@/shared/i18n/ar";
import { formatEpisode } from "@/shared/i18n/format";
import { tmdb } from "@/backend/tmdb/client";
import { getLatestEpisodes, isoDay } from "@/backend/tmdb/lists";

vi.mock("@/backend/tmdb/client", async (original) => ({ ...(await original<object>()), tmdb: vi.fn() }));
const mocked = vi.mocked(tmdb);

const series = (id: number) => ({ id, name: `Series ${id}`, first_air_date: "2020-01-01", genre_ids: [18], vote_average: 8, vote_count: 900, popularity: 5 });
const aired = (days: number, episode_number = 3) => ({ last_episode_to_air: { season_number: 2, episode_number, air_date: isoDay(days) } });

/** Answers the list with these series, and the details of each one with its entry. */
function answer(details: Record<number, object | Error>) {
  const ids = Object.keys(details).map(Number);
  mocked.mockImplementation(async (path: string) => {
    if (path === "/discover/tv") return { page: 1, results: ids.map(series), total_pages: 3, total_results: 60 };
    const found = details[Number(path.split("/")[2])];
    if (found instanceof Error) throw found;
    return found;
  });
}

beforeEach(() => {
  mocked.mockReset();
});

describe("getLatestEpisodes", () => {
  it("names the episode of each series, the newest first", async () => {
    answer({ 1: aired(-5), 2: aired(0, 9), 3: aired(-2) });
    const { results, totalPages } = await getLatestEpisodes("en");
    expect(results.map((r) => [r.id, r.episode])).toEqual([
      [2, { season: 2, number: 9, date: isoDay(0) }],
      [3, { season: 2, number: 3, date: isoDay(-2) }],
      [1, { season: 2, number: 3, date: isoDay(-5) }],
    ]);
    expect(totalPages).toBe(3);
  });

  it("asks for the last seven days without daily programmes", async () => {
    answer({ 1: aired(0) });
    await getLatestEpisodes("ar", 2);
    expect(mocked.mock.calls[0]).toEqual(["/discover/tv", expect.objectContaining({ page: 2, "air_date.gte": isoDay(-7), "air_date.lte": isoDay(0), without_genres: expect.stringContaining("10763") }), undefined]);
  });

  it("leaves out a series whose episode is older, still to come or unknown", async () => {
    answer({ 1: aired(-30), 2: aired(2), 3: {}, 4: { last_episode_to_air: null }, 5: aired(-1) });
    expect((await getLatestEpisodes("en")).results.map((r) => r.id)).toEqual([5]);
  });

  it("does without one failed series, but reports it when all of them fail", async () => {
    answer({ 1: new Error("busy"), 2: aired(-1) });
    expect((await getLatestEpisodes("en")).results.map((r) => r.id)).toEqual([2]);
    answer({ 1: new Error("busy"), 2: new Error("busy") });
    await expect(getLatestEpisodes("en")).rejects.toThrow("busy");
  });
});

it("an episode is written in the language of the page", () => {
  const episode = { season: 2, number: 5, date: "2026-12-20" };
  expect(formatEpisode("en", en, episode)).toBe("S2 E5 · Dec 20");
  expect(formatEpisode("ar", ar, episode)).toBe("م2 ح5 · 20 ديسمبر");
});
