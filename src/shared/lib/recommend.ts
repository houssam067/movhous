import type { MediaType, TitleSummary } from "@/shared/types/title";
import { sameTitle } from "./library";

export interface Seed {
  type: MediaType;
  id: number;
}
export const MAX_SEEDS = 6;

/** Reads "movie-603,tv-1399". Anything else is ignored. */
export function parseSeeds(raw: string | null): Seed[] {
  const seeds: Seed[] = [];
  for (const part of (raw ?? "").slice(0, 200).split(",")) {
    const match = /^(movie|tv)-([1-9]\d{0,8})$/.exec(part);
    const seed = match && { type: match[1] as MediaType, id: Number(match[2]) };
    if (seed && !seeds.some((s) => sameTitle(s, seed))) seeds.push(seed);
  }
  return seeds.slice(0, MAX_SEEDS);
}

export type SeedKind = "watched" | "added" | "followed" | "opened";
export const seedKey = (s: Seed) => `${s.type}-${s.id}`;

/** For each title, the first seed that led to it. `lists` are in the order of the seeds. */
export const seedOf = (title: Seed, lists: Seed[][], seeds: Seed[]): Seed | null => seeds[lists.findIndex((list) => list.some((t) => sameTitle(t, title)))] ?? null;

/** Titles suggested by several of the seeds come first, then the best placed ones. */
export function mergeRecommendations(lists: TitleSummary[][], seeds: Seed[], limit = 20): TitleSummary[] {
  const found = new Map<string, { title: TitleSummary; lists: number; place: number }>();
  for (const list of lists) {
    list.forEach((title, place) => {
      if (seeds.some((s) => sameTitle(s, title))) return;
      const key = `${title.type}-${title.id}`;
      const known = found.get(key);
      if (known) {
        known.lists++;
        known.place = Math.min(known.place, place);
      } else found.set(key, { title, lists: 1, place });
    });
  }
  return [...found.values()].sort((a, b) => b.lists - a.lists || a.place - b.place).slice(0, limit).map((f) => f.title);
}
