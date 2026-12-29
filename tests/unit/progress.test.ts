import { describe, expect, it } from "vitest";
import { NO_PROGRESS, parseProgress, PROGRESS_LIMIT, updateProgress, type TrailerProgress } from "@/shared/lib/progress";

const entry = (id: number, time: number, video = `video${id}xx`, duration = 120) => ({
  title: { type: "movie" as const, id, title: `T${id}`, year: 2020, poster: "/p.jpg", backdrop: "/b.jpg", rating: 7 }, video, videoName: "Trailer", time, duration,
});
const ids = (list: TrailerProgress[]) => list.map((p) => p.title.id);

describe("trailer progress", () => {
  it("keeps the latest position, the most recent title first", () => {
    let list = updateProgress(updateProgress(NO_PROGRESS, entry(1, 20.7)), entry(2, 30));
    expect(ids(list)).toEqual([2, 1]);
    list = updateProgress(list, entry(1, 41.9));
    expect(ids(list)).toEqual([1, 2]);
    expect(list[0].time).toBe(41);
  });

  it("ignores a trailer that barely started and drops one that ended", () => {
    expect(updateProgress(NO_PROGRESS, entry(1, 3))).toEqual([]);
    const list = updateProgress(NO_PROGRESS, entry(1, 60));
    expect(updateProgress(list, entry(1, 118))).toEqual([]);
  });

  it("does not lose the position when another video of the title is only opened", () => {
    const list = updateProgress(NO_PROGRESS, entry(1, 60));
    expect(updateProgress(list, entry(1, 2, "otherxxx"))).toEqual(list);
  });

  it("has a limit", () => {
    let list = NO_PROGRESS;
    for (let i = 1; i <= PROGRESS_LIMIT + 3; i++) list = updateProgress(list, entry(i, 20));
    expect(list).toHaveLength(PROGRESS_LIMIT);
  });

  it("survives a round trip and ignores damaged storage", () => {
    const list = updateProgress(NO_PROGRESS, entry(1, 60));
    expect(parseProgress(JSON.stringify(list))).toEqual(list);
    expect(parseProgress("{oops")).toEqual([]);
    expect(parseProgress(JSON.stringify([{ ...list[0], video: "../../x" }, null, { ...list[0], time: 500 }]))).toEqual([]);
  });
});
