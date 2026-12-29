import type { CardTitle } from "./card";
import { isSaved, sameTitle, toSaved, type SavedTitle } from "./library";

/** A series someone follows, and the day up to which its episodes are no longer new to them. */
export interface Followed {
  title: SavedTitle;
  /** As TMDB writes days: "2026-12-29". */
  seen: string;
}

export const FOLLOWS_KEY = "rideau:follows:v1";
/** Each one is looked up at TMDB, so there is an end to it. */
export const FOLLOW_LIMIT = 50;
export const NO_FOLLOWS: Followed[] = [];

export interface NewsEpisode { season: number; number: number; name: string; date: string }
export interface ShowNews {
  id: number;
  /** Out since the day that was asked about, the latest first. */
  aired: NewsEpisode[];
  /** Null when TMDB knows no date. */
  next: NewsEpisode | null;
}
export interface News { today: string; shows: ShowNews[] }

export const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);
export const isDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && dayOf(Date.parse(value)) === value;

export function parseFollows(raw: string | null): Followed[] {
  if (!raw) return NO_FOLLOWS;
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return NO_FOLLOWS;
    return data.filter((f: Followed | null): f is Followed => Boolean(f) && isSaved(f!.title) && f!.title.type === "tv" && isDay(f!.seen)).slice(0, FOLLOW_LIMIT);
  } catch {
    return NO_FOLLOWS;
  }
}

export const isFollowed = (list: Followed[], id: number) => list.some((f) => f.title.id === id);
export const follow = (list: Followed[], title: CardTitle, now: number): Followed[] => [{ title: toSaved(title, now), seen: dayOf(now) }, ...list.filter((f) => !sameTitle(f.title, title))].slice(0, FOLLOW_LIMIT);
export const unfollow = (list: Followed[], id: number) => list.filter((f) => f.title.id !== id);
export const markSeen = (list: Followed[], day: string) => list.map((f) => (f.seen < day ? { ...f, seen: day } : f));

/** Reads "1399.2026-12-01,1396.2026-11-20". Anything else is ignored. */
export function parseAsked(raw: string | null): { id: number; since: string }[] {
  const asked = new Map<number, string>();
  for (const part of (raw ?? "").slice(0, 2000).split(",")) {
    const match = /^([1-9]\d{0,8})\.(\d{4}-\d{2}-\d{2})$/.exec(part);
    if (match && isDay(match[2]) && !asked.has(Number(match[1]))) asked.set(Number(match[1]), match[2]);
  }
  return [...asked].slice(0, FOLLOW_LIMIT).map(([id, since]) => ({ id, since }));
}

/** What came out after one day, up to and with another. The latest first. */
export const airedBetween = (episodes: NewsEpisode[], since: string, today: string) =>
  episodes.filter((e) => e.date > since && e.date <= today).sort((a, b) => b.season - a.season || b.number - a.number);
