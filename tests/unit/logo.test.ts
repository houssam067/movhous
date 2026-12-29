import { describe, expect, it } from "vitest";
import { groundOf, isReadable, rankLogos } from "@/shared/lib/logo";

const logo = (file_path: string, iso_639_1: string | null, vote_average = 5) => ({ file_path, iso_639_1, vote_average, vote_count: 1, width: 300, height: 100 });
const pixels = (...colours: number[][]) => colours.flat();
const DARK = [17, 17, 17, 255], WHITE = [255, 255, 255, 255], RED = [200, 20, 30, 255], CLEAR = [0, 0, 0, 0];

describe("logos of titles", () => {
  it("puts the visitor's language first, then English, then none, and the best voted first in each", () => {
    const raw = [logo("/none.png", null, 9), logo("/en.png", "en", 4), logo("/en-best.svg", "en", 7), logo("/ar.png", "ar", 1), logo("/de.png", "de", 10)];
    expect(rankLogos(raw, "ar").map((l) => l.path)).toEqual(["/ar.png", "/en-best.svg", "/en.png", "/none.png"]);
    expect(rankLogos(raw, "en").map((l) => l.path)).toEqual(["/en-best.svg", "/en.png", "/none.png"]);
  });

  it("leaves out what cannot be drawn", () => {
    expect(rankLogos(undefined, "en")).toEqual([]);
    expect(rankLogos([logo("/a.jpg", "en"), { ...logo("/b.png", "en"), height: 0 }, { iso_639_1: "en" }], "en")).toEqual([]);
  });

  it("accepts a logo by its own pixels", () => {
    const ground = groundOf([120, 120, 120]);
    expect(isReadable(pixels(WHITE, WHITE, CLEAR), ground)).toBe(true);
    expect(isReadable(pixels(DARK, DARK, CLEAR), ground)).toBe(false);
    // A dark outline does no harm, light trim does not save dark lettering.
    expect(isReadable(pixels(WHITE, WHITE, WHITE, DARK), ground)).toBe(true);
    expect(isReadable(pixels(WHITE, DARK, DARK, DARK), ground)).toBe(false);
    expect(isReadable(pixels(CLEAR, CLEAR), ground)).toBe(false);
  });

  it("asks more of a logo on a bright photo", () => {
    expect(isReadable(RED, groundOf([10, 10, 10]))).toBe(true);
    expect(isReadable(RED, groundOf([255, 255, 255]))).toBe(false);
  });
});
