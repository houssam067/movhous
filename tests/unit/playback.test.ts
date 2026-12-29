import { existsSync, readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FREE_TITLES, SUBTITLE_LANGS, type Playable, type VideoSource } from "@/shared/config/films";
import { EMBED_ADAPTERS, embedExists, embedUrl } from "@/shared/lib/embeds";
import nextConfig from "../../next.config";
import { findPlayable, orderSources, parseEpisode, playableEpisodes } from "@/shared/lib/playback";
import { DEFAULT_SETTINGS, parseSettings, subtitleChoice, withDelay } from "@/frontend/lib/player-settings";
import { mergeRecommendations, parseSeeds } from "@/shared/lib/recommend";
import { parseSubtitles } from "@/frontend/lib/subtitles";
import { parseWatching, updateWatching, type Watching } from "@/shared/lib/watching";
import type { TitleSummary } from "@/shared/types/title";

const playables: Playable[] = FREE_TITLES.flatMap((t) => (t.type === "movie" ? [t] : Object.values(t.seasons).flatMap((s) => Object.values(s))));

describe("the catalogue of full films", () => {
  it("names a licence, a credit and a page to check for each title", () => {
    for (const { licence } of FREE_TITLES) {
      expect(licence.name && licence.credit).toBeTruthy();
      for (const url of [licence.url, licence.source]) expect(url).toMatch(/^https:\/\//);
    }
    expect(new Set(FREE_TITLES.map((t) => `${t.type}-${t.id}`)).size).toBe(FREE_TITLES.length);
  });

  it("only uses the hosts that the security policy lets through", () => {
    for (const { sources, embed } of playables) {
      expect(sources.length > 0 || embed).toBeTruthy();
      for (const { src } of sources) expect(src).toMatch(/^https:\/\/(upload\.wikimedia\.org|archive\.org)\//);
    }
  });

  it("only lists subtitles that exist, in Arabic and English", () => {
    const listed = new Set<string>();
    for (const { subtitles } of playables) {
      for (const [lang, { file }] of Object.entries(subtitles)) {
        expect(SUBTITLE_LANGS).toContain(lang);
        expect(file).toContain(`.${lang}.`);
        expect(existsSync(`public/subtitles/${file}`), file).toBe(true);
        const cues = parseSubtitles(readFileSync(`public/subtitles/${file}`, "utf8"));
        expect(cues.length, file).toBeGreaterThan(10);
        // The replacement character is what a wrong encoding leaves behind.
        expect(cues.every((c) => !c.text.includes("\uFFFD")), file).toBe(true);
        const arabic = cues.filter((c) => /[\u0600-\u06FF]/.test(c.text)).length / cues.length;
        if (lang === "ar") expect(arabic, file).toBeGreaterThan(0.8);
        else expect(arabic, file).toBeLessThan(0.05);
        listed.add(file);
      }
    }
    expect(readdirSync("public/subtitles").filter((f) => !listed.has(f))).toEqual([]);
  });
});

describe("players of other sites", () => {
  afterEach(() => vi.unstubAllGlobals());
  const plain = { at: 0, subtitles: null };

  it("only lists ids that fit their site, on hosts the security policy lets through", async () => {
    const [{ headers }] = await nextConfig.headers!();
    const frames = headers.find((h) => h.key === "Content-Security-Policy")!.value.split("; ").find((d) => d.startsWith("frame-src"))!.split(" ");
    for (const { embed } of playables) {
      if (!embed) continue;
      expect(new URL(embedUrl(embed, plain)).origin).toBe(EMBED_ADAPTERS[embed.provider].origin);
      expect(frames).toContain(EMBED_ADAPTERS[embed.provider].origin);
    }
  });
  it("writes the address each site expects", () => {
    expect(embedUrl({ provider: "youtube", id: "eRsGyueVLvQ" }, { at: 61.7, subtitles: "ar" })).toBe("https://www.youtube-nocookie.com/embed/eRsGyueVLvQ?playsinline=1&rel=0&start=61&cc_load_policy=1&cc_lang_pref=ar");
    expect(embedUrl({ provider: "vimeo", id: "123" }, { at: 30, subtitles: "en" })).toBe("https://player.vimeo.com/video/123?dnt=1&texttrack=en#t=30s");
  });
  it("refuses ids that are something else", () => {
    for (const id of ["../login", "https://example.com", "a?b=c", "tt0133093", ""]) {
      for (const provider of ["youtube", "vimeo"] as const) expect(() => embedUrl({ provider, id }, plain), id).toThrow();
    }
  });
  it("tells a missing film from a site that does not answer", async () => {
    const answer = (response: () => Promise<Response>) => vi.stubGlobal("fetch", vi.fn(response));
    const embed = { provider: "youtube", id: "eRsGyueVLvQ" } as const;
    answer(async () => new Response("{}"));
    expect(await embedExists(embed)).toBe(true);
    answer(async () => new Response("Not Found", { status: 404 }));
    expect(await embedExists(embed)).toBe(false);
    answer(async () => new Response("", { status: 429 }));
    expect(await embedExists(embed)).toBe(true);
    answer(async () => { throw new TypeError("offline"); });
    expect(await embedExists(embed)).toBe(true);
  });
});

describe("subtitles", () => {
  it("reads SRT with Windows line ends, a byte order mark and tags", () => {
    expect(parseSubtitles("\uFEFF1\r\n00:00:01,500 --> 00:00:03,000\r\n<i>مرحبا</i>\r\nبك\r\n\r\n2\r\n01:00:00,000 --> 01:00:01,000\r\n{\\an8}Tom &amp; Ann\r\n")).toEqual([
      { start: 1.5, end: 3, text: "مرحبا\nبك" },
      { start: 3600, end: 3601, text: "Tom & Ann" },
    ]);
  });
  it("reads WebVTT with settings, notes and names", () => {
    expect(parseSubtitles("WEBVTT\n\nNOTE hello\n\nintro\n00:02.000 --> 00:04.250 line:0 align:start\n<v Ada>Hello</v>\n")).toEqual([{ start: 2, end: 4.25, text: "Hello" }]);
  });
  it("skips damaged blocks and keeps the rest", () => {
    expect(parseSubtitles("1\nnonsense\nLost\n\n2\n00:00:05,000 --> 00:00:04,000\nBackwards\n\n3\n00:00:06,000 --> 00:00:07,000\nKept").map((c) => c.text)).toEqual(["Kept"]);
    expect(parseSubtitles("<html>404</html>")).toEqual([]);
  });
});

describe("playback", () => {
  const s = (height: number, type = "webm"): VideoSource => ({ src: `${type}${height}`, type, height });
  it("starts with the smallest picture that fills the player, then goes down before it goes up", () => {
    expect(orderSources([s(1080), s(480), s(240), s(360, "mov")], 400, (t) => t === "webm").map((x) => x.height)).toEqual([480, 240, 1080]);
    expect(orderSources([s(480), s(240)], 1080, () => true).map((x) => x.height)).toEqual([480, 240]);
    expect(orderSources([s(480)], 100, () => false)).toHaveLength(1);
  });
  it("finds episodes and refuses what does not exist", () => {
    const series = FREE_TITLES.find((t) => t.type === "tv")!;
    expect(playableEpisodes(series)).toHaveLength(6);
    expect(findPlayable("tv", series.id, { season: 1, episode: 6 })).not.toBeNull();
    expect(findPlayable("tv", series.id, { season: 1, episode: 7 })).toBeNull();
    expect(findPlayable("tv", series.id, null)).toBeNull();
    expect(findPlayable("movie", 1, null)).toBeNull();
    expect(parseEpisode(["1", "2"])).toEqual({ season: 1, episode: 2 });
    for (const parts of [undefined, ["1"], ["1", "x"], ["1", "2", "3"]]) expect(parseEpisode(parts)).toBeNull();
  });
  it("never picks a subtitle language without a file", () => {
    expect(subtitleChoice("ar", ["en"], ["en"])).toBeNull();
    expect(subtitleChoice(null, ["ar", "en"], ["ar-DZ"])).toBe("ar");
    expect(subtitleChoice(null, ["ar", "en"], ["fr"])).toBeNull();
    expect(subtitleChoice("off", ["ar", "en"], ["ar"])).toBeNull();
  });
  it("keeps a delay for each file, within limits", () => {
    expect(withDelay({ a: 1 }, "b", -0.5)).toEqual({ a: 1, b: -0.5 });
    expect(withDelay({ a: 1 }, "a", 0)).toEqual({});
    expect(withDelay({}, "a", 500)).toEqual({ a: 60 });
    expect(Object.keys(Array.from({ length: 60 }, (_, i) => `f${i}`).reduce((all, f) => withDelay(all, f, 1), {}))).toHaveLength(50);
    expect(parseSettings('{"subtitleDelays":{"a":1.5,"b":"x","c":999},"autoplayNext":false,"subtitlePosition":"top"}')).toMatchObject({ subtitleDelays: { a: 1.5 }, autoplayNext: false, subtitlePosition: "top" });
    expect(parseSettings('{"subtitleDelays":[],"subtitlePosition":"left"}')).toEqual(DEFAULT_SETTINGS);
  });
  it("repairs damaged settings", () => {
    expect(parseSettings("{oops")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('{"volume":7,"speed":9,"subtitles":"fr","quality":-1}')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('{"volume":0.4,"speed":1.5,"subtitles":"ar"}')).toMatchObject({ volume: 0.4, speed: 1.5, subtitles: "ar" });
  });
});

const title = (id: number, type: "movie" | "tv" = "movie") => ({ type, id, title: `T${id}`, poster: null, backdrop: null, year: 2000, rating: null }) as unknown as TitleSummary;

describe("continue watching", () => {
  const film = { title: title(1), episode: null, next: null, duration: 1000 };
  it("keeps the place, and drops a film at its credits", () => {
    const list = updateWatching([], { ...film, time: 300.7 });
    expect(list[0]).toMatchObject({ time: 300, duration: 1000, episode: null });
    expect(updateWatching(list, { ...film, time: 3 })).toBe(list);
    expect(updateWatching(list, { ...film, time: 960 })).toEqual([]);
    expect(parseWatching(JSON.stringify(list))).toHaveLength(1);
  });
  it("goes on to the next episode", () => {
    const episode = { title: title(2, "tv"), episode: { season: 1, episode: 1 }, next: { season: 1, episode: 2 }, duration: 100 };
    const list: Watching[] = updateWatching([], { ...episode, time: 99 });
    expect(list[0]).toMatchObject({ episode: { season: 1, episode: 2 }, time: 0 });
    expect(updateWatching(list, { ...episode, next: null, time: 99 })).toEqual([]);
  });
  it("ignores damaged data", () => {
    for (const raw of [null, "{", "{}", '[null,{"title":{}},{"time":1}]']) expect(parseWatching(raw)).toEqual([]);
  });
});

describe("recommendations", () => {
  it("only accepts well formed seeds, once each, up to six", () => {
    expect(parseSeeds("movie-1,movie-1,tv-1,person-2,movie-0,../x,movie-2e3")).toEqual([{ type: "movie", id: 1 }, { type: "tv", id: 1 }]);
    expect(parseSeeds("movie-1,movie-2,movie-3,movie-4,movie-5,movie-6,movie-7")).toHaveLength(6);
    expect(parseSeeds(null)).toEqual([]);
  });
  it("puts titles that several seeds share first, without the seeds", () => {
    expect(mergeRecommendations([[title(1), title(2), title(3)], [title(4), title(3)]], [{ type: "movie", id: 1 }]).map((t) => t.id)).toEqual([3, 4, 2]);
  });
});
