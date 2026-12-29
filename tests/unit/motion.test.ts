import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cssEase, EASE, TIME } from "@/frontend/lib/motion";
import { pageTarget } from "@/frontend/lib/rail";

describe("motion presets", () => {
  const css = readFileSync(new URL("../../src/frontend/styles/motion.css", import.meta.url), "utf8");
  it("are the same in code and in the stylesheet", () => {
    for (const [name, ms] of Object.entries(TIME)) expect(css).toContain(`--time-${name}: ${ms}ms;`);
    for (const name of Object.keys(EASE) as (keyof typeof EASE)[]) expect(css).toContain(`--ease-${name}: ${cssEase(name)};`);
  });
});

describe("paging a row", () => {
  // Ten posters of 100 with a gap of 10, seen through a window of 380 with 20 of margin: three whole ones fit.
  const items = Array.from({ length: 10 }, (_, i) => ({ start: 20 + i * 110, end: 120 + i * 110 }));
  const view = (left: number) => ({ left, width: 380, inset: 20 });

  it("puts the first poster that was cut off at the start", () => {
    expect(pageTarget(items, view(0), 1)).toBe(330);
    expect(pageTarget(items, view(330), 1)).toBe(660);
  });
  it("goes back over the same posters", () => {
    expect(pageTarget(items, view(660), -1)).toBe(330);
    expect(pageTarget(items, view(330), -1)).toBe(0);
    expect(pageTarget(items, view(0), -1)).toBe(0);
  });
  it("still moves when one item is wider than the window", () => {
    const wide = [{ start: 20, end: 620 }, { start: 630, end: 1230 }];
    expect(pageTarget(wide, view(0), 1)).toBe(610);
    expect(pageTarget(wide, view(610), -1)).toBe(0);
  });
});
