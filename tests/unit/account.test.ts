import { describe, expect, it } from "vitest";
import { cleanEmail, isPassword, safeNext } from "@/shared/lib/account";
import { EMPTY_LIBRARY, type SavedTitle } from "@/shared/lib/library";
import { applyChanges, diffEntries, fromEntries, isEmpty, toEntries } from "@/shared/lib/sync";

const film = (id: number, savedAt = id): SavedTitle => ({ type: "movie", id, title: `Film ${id}`, year: 2020, poster: null, backdrop: null, rating: null, savedAt });
const lists = (favorites: SavedTitle[]) => toEntries({ library: { ...EMPTY_LIBRARY, favorites }, trailers: [], watching: [], follows: [] });

describe("accounts", () => {
  it("goes on only to pages of this site after logging in", () => {
    expect(safeNext("/en/my-list?a=1", "ar")).toBe("/en/my-list?a=1");
    expect(safeNext("/ar/my-list", "en")).toBe("/ar/my-list");
    for (const bad of ["//evil.example", "/en//evil.example", "https://evil.example/en", "/\\evil.example", "/en\\@evil.example", "/en/../../evil", "/xx/a", "/fr/a", "/en\n/a", "javascript:alert(1)", null, 5, "/en/..//evil.example"]) expect(safeNext(bad, "ar")).toBe("/ar");
  });

  it("knows an email and a password", () => {
    expect(cleanEmail(" Ada@Example.COM ")).toBe("ada@example.com");
    for (const bad of ["ada", "a@b", "a b@c.d", "@c.d", `${"a".repeat(250)}@c.de`, 5]) expect(cleanEmail(bad)).toBeNull();
    expect(isPassword("1234567890")).toBe(true);
    expect(isPassword("123456789")).toBe(false);
    expect(isPassword("x".repeat(1001))).toBe(false);
  });

  it("finds and applies the changes between two states", () => {
    const before = lists([film(3), film(2), film(1)]);
    const now = lists([film(1, 9), film(3), film(4)]);
    const changes = diffEntries(before, now);
    expect(changes.put.map((e) => e.id)).toEqual([1, 4]);
    expect(changes.drop.map((e) => e.id)).toEqual([2]);
    expect(applyChanges(before, changes)).toEqual(now);
    expect(isEmpty(diffEntries(now, now))).toBe(true);
    expect(fromEntries(now).library.favorites.map((t) => t.id)).toEqual([1, 4, 3]);
  });
});
