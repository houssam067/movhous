import { describe, expect, it } from "vitest";
import { KEEP, LINE, linePoints, lineSeconds, lineY, pingTime, runFrames } from "@/frontend/lib/ping-line";

describe("signal line", () => {
  it("draws slow answers higher and stays inside its box", () => {
    expect(lineY(40)).toBeGreaterThan(lineY(400));
    expect(lineY(1)).toBe(LINE.low);
    expect(lineY(9000)).toBe(LINE.high);
  });

  it("holds only the measurements, newest at the right end", () => {
    expect(linePoints([])).toEqual([]);
    expect(linePoints([30, 800])).toEqual([[36, LINE.low], [40, LINE.high]]);
    expect(linePoints(Array(30).fill(50))).toHaveLength(KEEP);
  });

  it("runs quicker on a quicker connection, within limits", () => {
    expect(lineSeconds(40)).toBeCloseTo(1.4);
    expect(lineSeconds(300)).toBeGreaterThan(lineSeconds(100));
    expect(lineSeconds(5000)).toBe(4);
  });

  it("sends the point through every measurement", () => {
    const frames = runFrames(linePoints([50, 90, 60]));
    expect(frames.map((f) => f.offset)).toEqual([0, 0.4, 0.8, 1]);
    expect(frames[1].transform).toBe(`translate(36px, ${lineY(90)}px)`);
  });

  it("writes the time in three places at most", () => {
    expect(pingTime(66, "en")).toEqual({ figure: "66", unit: "ms" });
    expect(pingTime(1240, "ar")).toEqual({ figure: "1.2", unit: "s" });
  });
});
