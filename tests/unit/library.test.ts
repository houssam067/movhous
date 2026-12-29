import { describe, expect, it } from "vitest";
import { add, clear, EMPTY_LIBRARY, has, HISTORY_LIMIT, parseLibrary, remove, toSaved, type SavedTitle } from "@/shared/lib/library";

const title = (id: number, type: "movie" | "tv" = "movie"): SavedTitle => toSaved({ type, id, title: `T${id}`, year: 2020, poster: "/p.jpg", rating: 7 }, 1);

describe("personal library", () => {
  it("adds, finds and removes titles in each list separately", () => {
    const library = add(add(EMPTY_LIBRARY, "favorites", title(1)), "watchlist", title(2));
    expect(has(library, "favorites", title(1))).toBe(true);
    expect(has(library, "watchlist", title(1))).toBe(false);
    expect(remove(library, "favorites", title(1)).favorites).toEqual([]);
  });

  it("treats a movie and a series with the same id as different titles", () => {
    const library = add(EMPTY_LIBRARY, "favorites", title(1, "movie"));
    expect(has(library, "favorites", title(1, "tv"))).toBe(false);
  });

  it("moves a repeated view to the top and limits the history", () => {
    let library = EMPTY_LIBRARY;
    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) library = add(library, "history", title(i));
    library = add(library, "history", title(10));
    expect(library.history).toHaveLength(HISTORY_LIMIT);
    expect(library.history[0].id).toBe(10);
    expect(library.history.filter((t) => t.id === 10)).toHaveLength(1);
  });

  it("clears one list only", () => {
    const library = add(add(EMPTY_LIBRARY, "favorites", title(1)), "history", title(1));
    expect(clear(library, "history")).toEqual({ favorites: [title(1)], watchlist: [], history: [] });
  });

  it("survives a round trip through storage", () => {
    const library = add(EMPTY_LIBRARY, "watchlist", title(3));
    expect(parseLibrary(JSON.stringify(library))).toEqual(library);
  });

  it("ignores damaged storage", () => {
    expect(parseLibrary("{not json")).toEqual(EMPTY_LIBRARY);
    expect(parseLibrary("null")).toEqual({ favorites: [], watchlist: [], history: [] });
    expect(parseLibrary(JSON.stringify({ favorites: [title(1), { id: "x" }, null, { ...title(2), poster: "https://evil.example/x.jpg" }] })).favorites).toEqual([title(1)]);
  });
});
