import { describe, expect, it } from "vitest";
import { rankVideos, selectVideo } from "@/shared/lib/videos";
import type { TitleVideo } from "@/shared/types/title";

const video = (key: string, patch: Partial<TitleVideo> = {}): TitleVideo => ({ key, name: key, kind: "Trailer", official: true, language: "en", publishedAt: "2024-01-01", ...patch });

describe("trailer selection", () => {
  it("prefers an official trailer over teasers, clips and fan uploads", () => {
    const ranked = rankVideos([video("clip", { kind: "Clip" }), video("teaser", { kind: "Teaser" }), video("fan", { official: false, publishedAt: "2025-01-01" }), video("main")], "en");
    expect(ranked.map((v) => v.key)).toEqual(["main", "fan", "teaser", "clip"]);
  });

  it("prefers the visitor's language, then the newest", () => {
    const ranked = rankVideos([video("old", { publishedAt: "2020-01-01" }), video("new"), video("vf", { language: "fr", publishedAt: "2019-01-01" })], "fr");
    expect(ranked.map((v) => v.key)).toEqual(["vf", "new", "old"]);
  });

  it("does not open with a review spot that TMDB files as a trailer", () => {
    const ranked = rankVideos([video("spot", { name: "Review", publishedAt: "2025-01-01" }), video("main", { name: "New Trailer" }), video("vf", { name: "Bande-annonce VF", publishedAt: "2023-01-01" })], "en");
    expect(ranked.map((v) => v.key)).toEqual(["main", "vf", "spot"]);
  });

  it("lists a video only once", () => {
    expect(rankVideos([video("a"), video("a")], "en")).toHaveLength(1);
  });

  it("opens the requested video, or the best one if the request is unknown", () => {
    const ranked = [video("a"), video("b")];
    expect(selectVideo(ranked, "b")?.key).toBe("b");
    expect(selectVideo(ranked, "nope")?.key).toBe("a");
    expect(selectVideo([], "a")).toBeNull();
  });
});
