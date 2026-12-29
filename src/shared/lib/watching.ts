import type { CardTitle } from "./card";
import { isSaved, sameTitle, toSaved, type SavedTitle } from "./library";
import type { EpisodeRef } from "./playback";

/** How far someone got in a film, or in which episode of a series. */
export interface Watching {
  title: SavedTitle;
  /** Null for a film. */
  episode: EpisodeRef | null;
  /** Seconds. Both are 0 for an episode that comes next and was not started. */
  time: number;
  duration: number;
}

export const WATCHING_KEY = "rideau:watching:v1";
export const WATCHING_LIMIT = 20;
const STARTED_SECONDS = 10;
/** The credits count as the end. */
const FINISHED_SHARE = 0.95;
export const NOTHING_WATCHED: Watching[] = [];

export const isFinished = (time: number, duration: number) => duration > 0 && time >= duration * FINISHED_SHARE;

/** One entry per title, the latest first. A finished film leaves the list; a finished episode makes way for the next one. */
export function updateWatching(list: Watching[], entry: { title: CardTitle; episode: EpisodeRef | null; next: EpisodeRef | null; time: number; duration: number }): Watching[] {
  const { episode, next, time, duration } = entry;
  const others = list.filter((w) => !sameTitle(w.title, entry.title));
  const title = toSaved(entry.title);
  if (isFinished(time, duration)) return next ? [{ title, episode: next, time: 0, duration: 0 }, ...others].slice(0, WATCHING_LIMIT) : others;
  // Opening a film for a moment must not lose the place kept before.
  if (!(duration > 0) || time < STARTED_SECONDS) return list;
  return [{ title, episode, time: Math.floor(time), duration: Math.floor(duration) }, ...others].slice(0, WATCHING_LIMIT);
}

const isNumber = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
const isEpisode = (e: unknown): e is EpisodeRef | null => e === null || (typeof e === "object" && isNumber((e as EpisodeRef).season) && isNumber((e as EpisodeRef).episode));

export function parseWatching(raw: string | null): Watching[] {
  if (!raw) return NOTHING_WATCHED;
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return NOTHING_WATCHED;
    return data.filter((w: Watching | null): w is Watching =>
      Boolean(w) && isSaved(w!.title) && isEpisode(w!.episode) && (w!.title.type === "tv") === (w!.episode !== null) && isNumber(w!.time) && isNumber(w!.duration) && (w!.time === 0 || w!.time < w!.duration),
    ).slice(0, WATCHING_LIMIT);
  } catch {
    return NOTHING_WATCHED;
  }
}
