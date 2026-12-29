import type { CardTitle } from "./card";
import { isSaved, sameTitle, toSaved, type SavedTitle } from "./library";

/** How far someone got in one trailer. */
export interface TrailerProgress {
  title: SavedTitle;
  video: string;
  videoName: string;
  /** Seconds. */
  time: number;
  duration: number;
}

export const PROGRESS_KEY = "rideau:progress:v1";
export const PROGRESS_LIMIT = 12;
/** A trailer counts as started after this many seconds, and as finished in its last few percent. */
const STARTED_SECONDS = 5;
const FINISHED_SHARE = 0.95;
export const NO_PROGRESS: TrailerProgress[] = [];

export const isUnfinished = (time: number, duration: number) => duration > 0 && time >= STARTED_SECONDS && time < duration * FINISHED_SHARE;

/** Keeps one trailer per title, the latest first. A finished trailer leaves the list. */
export function updateProgress(list: TrailerProgress[], entry: { title: CardTitle; video: string; videoName: string; time: number; duration: number }): TrailerProgress[] {
  const { time, duration } = entry;
  const others = list.filter((p) => !sameTitle(p.title, entry.title));
  if (isUnfinished(time, duration)) return [{ ...entry, title: toSaved(entry.title), time: Math.floor(time), duration: Math.floor(duration) }, ...others].slice(0, PROGRESS_LIMIT);
  // Opening another trailer of the same title must not lose the one already under way.
  const own = list.find((p) => sameTitle(p.title, entry.title));
  return own && own.video === entry.video && duration > 0 && time >= duration * FINISHED_SHARE ? others : list;
}

export function parseProgress(raw: string | null): TrailerProgress[] {
  if (!raw) return NO_PROGRESS;
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return NO_PROGRESS;
    return data.filter((p: Partial<TrailerProgress> | null): p is TrailerProgress =>
      Boolean(p) && isSaved(p!.title) && typeof p!.video === "string" && /^[\w-]{6,20}$/.test(p!.video) && typeof p!.videoName === "string" &&
      typeof p!.time === "number" && typeof p!.duration === "number" && isUnfinished(p!.time, p!.duration),
    ).slice(0, PROGRESS_LIMIT);
  } catch {
    return NO_PROGRESS;
  }
}
