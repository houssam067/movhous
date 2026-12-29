import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { airedBetween, follow, FOLLOW_LIMIT, markSeen, parseAsked, parseFollows, unfollow } from "@/shared/lib/follows";
import { EMPTY_LIBRARY } from "@/shared/lib/library";
import { seedOf } from "@/shared/lib/recommend";
import { fromEntries, parseEntry, toEntries } from "@/shared/lib/sync";
import { getShowNews } from "@/backend/tmdb/news";

const NOW = Date.parse("2026-12-29T18:00:00Z");
const show = (id: number) => ({ type: "tv" as const, id, title: `Show ${id}`, year: 2020, poster: null, backdrop: null, rating: null });
const episode = (season: number, number: number, date: string) => ({ season, number, name: "", date });

describe("followed series", () => {
  it("start with nothing new, and stop at the limit", () => {
    const list = follow(follow([], show(1), NOW), show(2), NOW);
    expect(list.map((f) => [f.title.id, f.seen])).toEqual([[2, "2026-12-29"], [1, "2026-12-29"]]);
    expect(unfollow(list, 2).map((f) => f.title.id)).toEqual([1]);
    let many = list;
    for (let i = 10; i < 80; i++) many = follow(many, show(i), NOW);
    expect(many).toHaveLength(FOLLOW_LIMIT);
  });

  it("are marked as seen up to a day, never back", () => {
    const list = follow([], show(1), NOW);
    expect(markSeen(list, "2026-12-01")[0].seen).toBe("2026-12-29");
    expect(markSeen(list, "2027-01-02")[0].seen).toBe("2027-01-02");
  });

  it("drop what is damaged", () => {
    const good = follow([], show(1), NOW)[0];
    expect(parseFollows(JSON.stringify([good, null, { ...good, seen: "2026-02-30" }, { ...good, seen: 5 }, { title: { ...good.title, type: "movie" }, seen: good.seen }]))).toEqual([good]);
    for (const raw of [null, "", "{", "5", "{}"]) expect(parseFollows(raw)).toEqual([]);
  });

  it("travel to the account and back, with nothing extra", () => {
    const follows = follow([], show(7), NOW);
    const entries = toEntries({ library: EMPTY_LIBRARY, trailers: [], watching: [], follows });
    expect(entries).toEqual([{ list: "follows", type: "tv", id: 7, data: follows[0], savedAt: NOW }]);
    expect(fromEntries(entries).follows).toEqual(follows);
    expect(parseEntry({ list: "follows", data: { ...follows[0], more: "x" } })).toEqual(entries[0]);
    expect(parseEntry({ list: "follows", data: { ...follows[0], seen: "soon" } })).toBeNull();
  });

  it("are asked about with sound ids and days only", () => {
    expect(parseAsked("12.2026-12-01,x,12.2026-11-01,0.2026-12-01,5.2026-13-01,7.2026-12-02")).toEqual([{ id: 12, since: "2026-12-01" }, { id: 7, since: "2026-12-02" }]);
    expect(parseAsked(Array.from({ length: 90 }, (_, i) => `${i + 1}.2026-12-01`).join(","))).toHaveLength(FOLLOW_LIMIT);
    expect(parseAsked(null)).toEqual([]);
  });

  it("count what came out after one day, up to and with today", () => {
    const all = [episode(1, 9, "2026-12-20"), episode(2, 1, "2026-12-22"), episode(2, 2, "2026-12-29"), episode(2, 3, "2026-12-30")];
    expect(airedBetween(all, "2026-12-20", "2026-12-29").map((e) => e.number)).toEqual([2, 1]);
  });
});

describe("news from TMDB", () => {
  const answers: Record<string, unknown> = {};
  const asked: string[] = [];
  beforeEach(() => {
    vi.stubEnv("TMDB_ACCESS_TOKEN", "token");
    asked.length = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: URL) => {
      const path = url.pathname.replace(/^\/3/, "");
      asked.push(path);
      return path in answers ? Response.json(answers[path]) : new Response("{}", { status: 404 });
    }));
  });
  afterEach(() => { vi.unstubAllGlobals(); for (const key in answers) delete answers[key]; });
  const raw = (season_number: number, episode_number: number, air_date: string | null) => ({ id: 1, season_number, episode_number, air_date, name: `N${episode_number}` });

  it("asks for a season only when something is new", async () => {
    answers["/tv/1"] = { last_episode_to_air: raw(2, 3, "2026-12-10"), next_episode_to_air: raw(2, 4, "2027-01-03") };
    expect(await getShowNews(1, "2026-12-20", "en", "2026-12-29")).toEqual({ id: 1, aired: [], next: { season: 2, number: 4, name: "N4", date: "2027-01-03" } });
    expect(asked).toEqual(["/tv/1"]);
  });

  it("looks back into the season before when the whole season is new", async () => {
    answers["/tv/1"] = { last_episode_to_air: raw(2, 1, "2026-12-28"), next_episode_to_air: null };
    answers["/tv/1/season/2"] = { season_number: 2, episodes: [raw(2, 1, "2026-12-28"), raw(2, 2, "2027-01-04"), raw(2, 3, null)] };
    answers["/tv/1/season/1"] = { season_number: 1, episodes: [raw(1, 8, "2026-12-10"), raw(1, 9, "2026-12-24")] };
    const news = await getShowNews(1, "2026-12-20", "en", "2026-12-29");
    expect(news.aired.map((e) => [e.season, e.number])).toEqual([[2, 1], [1, 9]]);
    expect(news.next).toMatchObject({ season: 2, number: 2, date: "2027-01-04" });
  });

  it("invents no date", async () => {
    answers["/tv/1"] = { last_episode_to_air: raw(1, 3, "2020-01-01"), next_episode_to_air: raw(1, 4, null) };
    expect(await getShowNews(1, "2026-12-20", "en", "2026-12-29")).toEqual({ id: 1, aired: [], next: null });
  });

  it("counts an episode whose day has come, though TMDB still calls it the next one", async () => {
    answers["/tv/1"] = { last_episode_to_air: raw(1, 3, "2026-12-20"), next_episode_to_air: raw(1, 4, "2026-12-29") };
    const news = await getShowNews(1, "2026-12-20", "en", "2026-12-29");
    expect(news).toMatchObject({ aired: [{ number: 4 }], next: null });
  });
});

it("names the title a suggestion came from", () => {
  const [a, b] = [{ type: "movie" as const, id: 1 }, { type: "tv" as const, id: 2 }];
  const x = { type: "movie" as const, id: 9 };
  expect(seedOf(x, [[], [x]], [a, b])).toEqual(b);
  expect(seedOf(x, [[x], [x]], [a, b])).toEqual(a);
  expect(seedOf(x, [[], []], [a, b])).toBeNull();
});
