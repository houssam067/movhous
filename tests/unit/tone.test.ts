import { describe, expect, it } from "vitest";
import { hueOf, toneColor, tonesOf } from "@/shared/lib/tone";

const fill = (...parts: [count: number, r: number, g: number, b: number][]) => parts.flatMap(([count, ...rgb]) => Array.from({ length: count }, () => rgb).flat());

describe("tonesOf", () => {
  it("finds a strong colour in a dark picture", () => {
    const [main] = tonesOf([fill([90, 5, 5, 5], [10, 20, 160, 60])]);
    expect(Math.abs(main.hue - hueOf(20, 160, 60).hue)).toBeLessThan(16);
  });
  it("gives a second colour only when it is clearly another one", () => {
    expect(tonesOf([fill([50, 200, 120, 40], [50, 30, 90, 200])])).toHaveLength(2);
    expect(tonesOf([fill([50, 200, 120, 40], [50, 210, 130, 40])])).toHaveLength(1);
  });
  it("stays without colour for black and white, and without pictures", () => {
    expect(tonesOf([fill([50, 20, 20, 20], [50, 240, 240, 240])])).toEqual([]);
    expect(tonesOf([])).toEqual([]);
  });
  it("keeps the same brightness and limits the strength", () => {
    expect(toneColor({ hue: 30, chroma: 0.3 })).toBe("oklch(0.36 0.100 30)");
  });
});
