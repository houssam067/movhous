import { describe, expect, it, vi } from "vitest";
import type { RailConfig } from "@/frontend/config/rails";
import { distinctRows, MAX_ROW, MIN_ROW } from "@/frontend/lib/rows";
import type { TitleSummary } from "@/shared/types/title";

const titles = (from: number, to: number, type = "movie") => Array.from({ length: to - from + 1 }, (_, i) => ({ type, id: from + i }) as TitleSummary);
const rail = (id: string, ...pages: (TitleSummary[] | Error)[]) => {
  const load = vi.fn(async (_lang: string, page: number) => {
    const results = pages[page - 1];
    if (results instanceof Error) throw results;
    return { page, totalPages: pages.length, totalResults: 0, results };
  });
  return { id, href: "", load } satisfies RailConfig as RailConfig & { load: typeof load };
};
const ids = async (row: { titles: Promise<TitleSummary[]> }) => (await row.titles).map((t) => t.id);

describe("distinctRows", () => {
  it("shows a title in the first row it belongs to only", async () => {
    const [a, b, c] = distinctRows([rail("a", titles(1, 20)), rail("b", titles(5, 40)), rail("c", titles(15, 60))], "en");
    expect(await ids(a)).toEqual(titles(1, 20).map((t) => t.id));
    expect(await ids(b)).toEqual(titles(21, 40).map((t) => t.id));
    expect(await ids(c)).toEqual(titles(41, 60).map((t) => t.id));
  });

  it("tells films and series with the same number apart", async () => {
    const [, series] = distinctRows([rail("a", titles(1, 20)), rail("b", titles(1, 20, "tv"))], "en");
    expect(await ids(series)).toHaveLength(20);
  });

  it("asks for a second page only when a row gets short", async () => {
    const full = rail("a", titles(1, 20), titles(21, 40));
    const short = rail("b", titles(11, 30), titles(31, 50));
    const rows = distinctRows([full, short], "en");
    expect(await ids(rows[1])).toHaveLength(MAX_ROW);
    expect(full.load).toHaveBeenCalledTimes(1);
    expect(short.load).toHaveBeenCalledTimes(2);
    expect(MIN_ROW).toBeLessThan(MAX_ROW);
  });

  it("a failing row fails alone, and a failing second page costs nothing", async () => {
    const [bad, good, last] = distinctRows([rail("a", new Error("down")), rail("b", titles(1, 5), new Error("down")), rail("c", titles(4, 30))], "en");
    await expect(bad.titles).rejects.toThrow("down");
    expect(await ids(good)).toEqual([1, 2, 3, 4, 5]);
    expect((await ids(last))[0]).toBe(6);
  });
});
