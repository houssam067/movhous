import { parseFollows, type Followed } from "./follows";
import { isSaved, type Library, type ListName, type SavedTitle } from "./library";
import { PROFILE_LIMIT, type AvatarId, type Profile, type Profiles } from "./profiles";
import { parseProgress, type TrailerProgress } from "./progress";
import { parseWatching, type Watching } from "./watching";

/** What an account keeps of a profile: one entry per title in each list. "trailer" and "watching" hold a place, "follows" a day. */
export const ENTRY_LISTS = ["favorites", "watchlist", "history", "trailer", "watching", "follows"] as const;
export type EntryList = (typeof ENTRY_LISTS)[number];
export interface EntryKey { list: EntryList; type: "movie" | "tv"; id: number }
export interface Entry extends EntryKey {
  data: SavedTitle | TrailerProgress | Watching | Followed;
  /** Milliseconds. The latest comes first in its list. */
  savedAt: number;
}
export interface Changes { put: Entry[]; drop: EntryKey[] }
export interface Lists { library: Library; trailers: TrailerProgress[]; watching: Watching[]; follows: Followed[] }

/** The most one list of an account holds. The same as in the browser, where that has a limit. */
export const ENTRY_LIMITS: Record<EntryList, number> = { favorites: 1000, watchlist: 1000, history: 60, trailer: 12, watching: 20, follows: 50 };

export const entryKey = (e: EntryKey) => `${e.list}/${e.type}/${e.id}`;

/** PostgreSQL cannot store a null character or half a character pair. */
export const cleanText = (value: unknown, limit: number): string => (typeof value === "string" ? value.replaceAll("\0", "").slice(0, limit).toWellFormed() : "");
const numberOrNull = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
const isTime = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value > 0 && value < 8e15;

/** Only the known fields, in a fixed order, so that equal titles have equal text. */
const cleanTitle = (t: SavedTitle): SavedTitle => ({
  type: t.type, id: t.id, title: cleanText(t.title, 300), year: numberOrNull(t.year),
  poster: t.poster && cleanText(t.poster, 100), backdrop: t.backdrop ? cleanText(t.backdrop, 100) : null,
  rating: numberOrNull(t.rating), savedAt: isTime(t.savedAt) ? Math.floor(t.savedAt) : 1,
});

/** Checks one entry from outside and keeps only what belongs in it, or gives null. */
export function parseEntry(value: unknown): Entry | null {
  const e = value as Partial<Entry> | null;
  if (typeof e !== "object" || e === null || !ENTRY_LISTS.includes(e.list as EntryList)) return null;
  const list = e.list as EntryList;
  if (list === "follows") {
    const followed = parseFollows(JSON.stringify([e.data ?? null]))[0];
    if (!followed || followed.title.id < 1 || followed.title.id > 2_147_483_647) return null;
    const title = cleanTitle(followed.title);
    return { list, type: title.type, id: title.id, data: { title, seen: followed.seen }, savedAt: title.savedAt };
  }
  if (list === "trailer" || list === "watching") {
    // The readers of the browser's own data know what a sound place looks like.
    const raw = JSON.stringify([e.data ?? null]);
    const place = list === "trailer" ? parseProgress(raw)[0] : parseWatching(raw)[0];
    if (!place) return null;
    const title = cleanTitle(place.title);
    if (title.id < 1 || title.id > 2_147_483_647) return null;
    const time = Math.floor(place.time);
    const duration = Math.floor(place.duration);
    const data = "video" in place
      ? { title, video: place.video, videoName: cleanText(place.videoName, 300), time, duration }
      : { title, episode: place.episode && { season: place.episode.season, episode: place.episode.episode }, time, duration };
    return { list, type: title.type, id: title.id, data, savedAt: title.savedAt };
  }
  if (!isSaved(e.data) || e.data.id < 1 || e.data.id > 2_147_483_647) return null;
  const data = cleanTitle(e.data);
  return { list, type: data.type, id: data.id, data, savedAt: data.savedAt };
}

export function parseKey(value: unknown): EntryKey | null {
  const k = value as Partial<EntryKey> | null;
  if (typeof k !== "object" || k === null || !ENTRY_LISTS.includes(k.list as EntryList)) return null;
  if ((k.type !== "movie" && k.type !== "tv") || !Number.isInteger(k.id) || k.id! < 1 || k.id! > 2_147_483_647) return null;
  return { list: k.list!, type: k.type, id: k.id! };
}

/** Sound entries only, one per title and list, the latest first. */
export function parseEntries(values: unknown): Entry[] {
  if (!Array.isArray(values)) return [];
  const all = new Map<string, Entry>();
  for (const value of values) {
    const entry = parseEntry(value);
    if (entry && !all.has(entryKey(entry))) all.set(entryKey(entry), entry);
  }
  return [...all.values()].sort((a, b) => b.savedAt - a.savedAt);
}

export const toEntries = ({ library, trailers, watching, follows }: Lists): Entry[] =>
  parseEntries([
    ...(["favorites", "watchlist", "history"] as const).flatMap((list) => library[list].map((data) => ({ list, data }))),
    ...trailers.map((data) => ({ list: "trailer", data })),
    ...watching.map((data) => ({ list: "watching", data })),
    ...follows.map((data) => ({ list: "follows", data })),
  ]);

export function fromEntries(entries: Entry[]): Lists {
  const of = <T>(list: EntryList) => entries.filter((e) => e.list === list).map((e) => e.data as T);
  const saved = (list: ListName) => of<SavedTitle>(list);
  return { library: { favorites: saved("favorites"), watchlist: saved("watchlist"), history: saved("history") }, trailers: of("trailer"), watching: of("watching"), follows: of("follows") };
}

/** What has to change to get from one state to the other. */
export function diffEntries(before: Entry[], now: Entry[]): Changes {
  const old = new Map(before.map((e) => [entryKey(e), JSON.stringify(e.data)]));
  const kept = new Set(now.map(entryKey));
  return {
    put: now.filter((e) => old.get(entryKey(e)) !== JSON.stringify(e.data)),
    drop: before.filter((e) => !kept.has(entryKey(e))).map(({ list, type, id }) => ({ list, type, id })),
  };
}

export function applyChanges(entries: Entry[], { put, drop }: Changes): Entry[] {
  const gone = new Set([...put, ...drop].map(entryKey));
  return [...put, ...entries.filter((e) => !gone.has(entryKey(e)))].sort((a, b) => b.savedAt - a.savedAt);
}

export const isEmpty = ({ put, drop }: Changes) => !put.length && !drop.length;

/* ---------- Bringing along what a browser kept before there was an account ---------- */

/** One profile of the browser. Lists kept without a profile have no name and no avatar. */
export interface ImportSource { name: string | null; avatar: AvatarId | null; entries: Entry[] }
export interface ImportPlan {
  /** Without a target, a new profile is made. */
  bring: { source: ImportSource; target: Profile | null }[];
  /** There is no room for these. */
  left: ImportSource[];
}

/** A profile goes to the one of the same name, or becomes a new one while there is room. */
export function planImport(sources: ImportSource[], { active, list }: Profiles): ImportPlan {
  const plan: ImportPlan = { bring: [], left: [] };
  let room = PROFILE_LIMIT - list.length;
  for (const source of sources) {
    const target = source.name === null ? list.find((p) => p.id === active) : list.find((p) => p.name.toLowerCase() === source.name!.toLowerCase());
    if (target) {
      if (source.entries.length) plan.bring.push({ source, target });
    } else if (room-- > 0) plan.bring.push({ source, target: null });
    else plan.left.push(source);
  }
  return plan;
}
