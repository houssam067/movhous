import type { MediaType, TitleSummary } from "@/shared/types/title";

export type ListName = "favorites" | "watchlist" | "history";

/** Just enough to draw a card without asking TMDB again. */
export interface SavedTitle {
  type: MediaType;
  id: number;
  title: string;
  year: number | null;
  poster: string | null;
  /** Missing in lists saved by earlier versions. */
  backdrop?: string | null;
  rating: number | null;
  savedAt: number;
}

export type Library = Record<ListName, SavedTitle[]>;

export const STORAGE_KEY = "rideau:library:v1" as const;
export const HISTORY_LIMIT = 60;
export const EMPTY_LIBRARY: Library = Object.freeze({ favorites: [], watchlist: [], history: [] }) as unknown as Library;

export const sameTitle = (a: { type: MediaType; id: number }, b: { type: MediaType; id: number }) => a.type === b.type && a.id === b.id;

export const toSaved = (t: Pick<TitleSummary, "type" | "id" | "title" | "year" | "poster" | "rating"> & { backdrop?: string | null }, savedAt = Date.now()): SavedTitle => ({
  type: t.type, id: t.id, title: t.title, year: t.year, poster: t.poster, backdrop: t.backdrop ?? null, rating: t.rating, savedAt,
});

export const has = (library: Library, list: ListName, t: { type: MediaType; id: number }) => library[list].some((s) => sameTitle(s, t));

/** Puts a title first. Adding one that is already there moves it to the top. */
export function add(library: Library, list: ListName, title: SavedTitle): Library {
  const next = [title, ...library[list].filter((s) => !sameTitle(s, title))];
  return { ...library, [list]: list === "history" ? next.slice(0, HISTORY_LIMIT) : next };
}

export const remove = (library: Library, list: ListName, title: { type: MediaType; id: number }): Library => ({
  ...library,
  [list]: library[list].filter((s) => !sameTitle(s, title)),
});

export const clear = (library: Library, list: ListName): Library => ({ ...library, [list]: [] });

export function isSaved(value: unknown): value is SavedTitle {
  const v = value as SavedTitle | null;
  return (
    typeof v === "object" && v !== null &&
    (v.type === "movie" || v.type === "tv") &&
    Number.isInteger(v.id) &&
    typeof v.title === "string" &&
    (v.poster === null || (typeof v.poster === "string" && v.poster.startsWith("/"))) &&
    (v.backdrop === undefined || v.backdrop === null || (typeof v.backdrop === "string" && v.backdrop.startsWith("/")))
  );
}

/** Reads stored data defensively: anything damaged is dropped instead of breaking the page. */
export function parseLibrary(raw: string | null): Library {
  if (!raw) return EMPTY_LIBRARY;
  try {
    const data = JSON.parse(raw) as Partial<Record<ListName, unknown>>;
    const list = (name: ListName) => (Array.isArray(data?.[name]) ? (data[name] as unknown[]).filter(isSaved) : []);
    return { favorites: list("favorites"), watchlist: list("watchlist"), history: list("history") };
  } catch {
    return EMPTY_LIBRARY;
  }
}
