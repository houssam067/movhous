import { beforeEach, describe, expect, it, vi } from "vitest";
import { averageOf, bestOf, linesOf, SCALE, stepOf, worthShowing, type RatedEpisode, type RatedSeason } from "@/shared/lib/ratings";
import { tmdb } from "@/backend/tmdb/client";
import { getRatings, groupSeasons, toRated } from "@/backend/tmdb/ratings";

vi.mock("@/backend/tmdb/client", async (original) => ({ ...(await original<object>()), tmdb: vi.fn() }));
const mocked = vi.mocked(tmdb);
beforeEach(() => { mocked.mockReset(); });

const episode = (number: number, rating: number | null, votes = 50): RatedEpisode => ({ number, name: `E${number}`, date: "2020-01-01", rating, votes, aired: true });
const season = (number: number, ...episodes: RatedEpisode[]): RatedSeason => ({ number, average: averageOf(episodes), episodes });

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

describe("the colours", () => {
  it("change exactly at the limits", () => {
    expect([0.5, 5.9, 6, 6.9, 7, 7.4, 7.5, 8, 8.5, 8.9, 9, 10].map((r) => stepOf(r).from)).toEqual([0, 0, 6, 6, 7, 7, 7.5, 8, 8.5, 8.5, 9, 9]);
  });

  it("get lighter at every step", () => {
    const light = SCALE.map((s) => luminance(s.color));
    expect(light).toEqual(light.toSorted((a, b) => a - b));
    light.slice(1).forEach((l, i) => expect((l + 0.05) / (light[i] + 0.05)).toBeGreaterThan(1.2));
  });

  it("leave every number a contrast of 4.5 to 1", () => {
    for (const { color, text } of SCALE) {
      const [a, b] = [luminance(color), luminance(text)].toSorted((x, y) => y - x);
      expect((a + 0.05) / (b + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("averages and the best", () => {
  it("counts only episodes with a rating", () => {
    expect(averageOf([episode(1, 8), episode(2, null), episode(3, 9.1)])).toBe(8.6);
    expect(averageOf([episode(1, null)])).toBeNull();
    expect(averageOf([])).toBeNull();
  });

  it("does not trust a 10 from two votes", () => {
    const seasons = [season(1, episode(1, 8), episode(2, 10, 2), episode(3, 8.5), episode(4, 7)), season(2, episode(1, 9), episode(2, 9, 90), episode(3, 9))];
    expect(bestOf(seasons)).toEqual({ best: { season: 2, number: 2, name: "E2", rating: 9 }, bestSeason: { number: 2, average: 9 } });
  });

  it("names none with too little to compare", () => {
    expect(bestOf([season(1, episode(1, 8), episode(2, 9))])).toEqual({ best: null, bestSeason: null });
    expect(bestOf([season(1, episode(1, 8), episode(2, 9), episode(3, 7))])).toMatchObject({ best: { number: 2 }, bestSeason: null });
  });
});

it("leaves the map out when almost nothing is rated", () => {
  const none = [2, 3, 4, 5, 6].map((n) => episode(n, null));
  expect(worthShowing([season(1, episode(1, 8), ...none)])).toBe(false);
  expect(worthShowing([season(1, episode(1, 8), ...none.slice(1))])).toBe(true);
  expect(worthShowing([season(1, episode(1, 8), ...none.map((e) => ({ ...e, aired: false })))])).toBe(true);
  expect(worthShowing([season(1, episode(1, null))])).toBe(false);
});

describe("linesOf", () => {
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ number: from + i }));

  it("puts each episode under its number and leaves gaps empty", () => {
    const { columns, lines } = linesOf([{ number: 1, episodes: [{ number: 1 }, { number: 3 }] }, { number: 2, episodes: run(1, 4) }]);
    expect(columns).toBe(4);
    expect(lines[0].cells.map((c) => c?.number ?? null)).toEqual([1, null, 3, null]);
  });

  it("cuts long seasons and series that count on into lines", () => {
    const { columns, lines } = linesOf([{ number: 1, episodes: run(1, 45) }, { number: 2, episodes: run(46, 50) }]);
    expect(columns).toBeNull();
    expect(lines.map((l) => [l.season, l.first, l.cells.length, l.cells[0]?.number])).toEqual([[1, true, 20, 1], [1, false, 20, 21], [1, false, 5, 41], [2, true, 5, 46]]);
  });
});

describe("the data", () => {
  it("shows no rating without votes or before the episode has aired", () => {
    const raw = { id: 1, episode_number: 1, vote_average: 8.26, vote_count: 9 };
    expect(toRated({ ...raw, air_date: "2026-01-01" }, "2026-06-01")).toMatchObject({ rating: 8.3, votes: 9, aired: true });
    expect(toRated({ ...raw, air_date: "2026-07-01" }, "2026-06-01")).toMatchObject({ rating: null, votes: 0, aired: false });
    expect(toRated({ ...raw, air_date: "2026-01-01", vote_count: 0 }, "2026-06-01")).toMatchObject({ rating: null, aired: true });
    expect(toRated({ id: 1, episode_number: 1, air_date: null }, "2026-06-01")).toMatchObject({ rating: null, aired: false });
    expect(toRated({ ...raw, air_date: null }, "2026-06-01")).toMatchObject({ rating: 8.3, aired: true });
  });

  it("asks for at most 20 seasons and about 100 episodes together", () => {
    const of = (...counts: number[]) => counts.map((episodeCount, i) => ({ number: i + 1, episodeCount }));
    expect(groupSeasons(of(...Array<number>(25).fill(2))).map((g) => g.length)).toEqual([20, 5]);
    expect(groupSeasons(of(60, 50, 197, 10))).toEqual([[1], [2], [3], [4]]);
  });

  const answer = (votes: number) => mocked.mockImplementation(async (path: string, params?: object) => {
    const parts = String((params as { append_to_response?: string }).append_to_response);
    if (!parts.startsWith("season/")) return { id: 7, name: "Series", seasons: [0, 1, 2].map((n) => ({ season_number: n, episode_count: 3 })), number_of_seasons: 2 };
    return Object.fromEntries(parts.split(",").map((key) => [key, { episodes: [3, 1, 2].map((n) => ({ id: n, episode_number: n, name: `E${n}`, air_date: "2020-01-01", vote_average: 7 + n / 2, vote_count: votes })) }]));
  });

  it("leaves out specials and puts the episodes in order", async () => {
    answer(20);
    const found = await getRatings(7, "en");
    expect(found?.seasons.map((s) => [s.number, s.average, s.episodes.map((e) => e.number)])).toEqual([[1, 8, [1, 2, 3]], [2, 8, [1, 2, 3]]]);
    expect(mocked.mock.calls.filter(([, p]) => String(p?.append_to_response).startsWith("season/"))).toHaveLength(1);
  });

  it("is null when nobody has voted", async () => {
    answer(0);
    expect(await getRatings(8, "en")).toBeNull();
  });
});
