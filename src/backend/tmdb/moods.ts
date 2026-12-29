import "server-only";
import { cache } from "react";
import { MOOD_IDS, MOODS, type MoodId } from "@/shared/config/moods";
import { TTL } from "./client";
import { discoverRaw, moodParams, resolveKeywords } from "./lists";

/** Films a mood may choose its photo from, so that one shared by several moods is used once. */
async function photosOf(mood: MoodId): Promise<string[]> {
  const recipe = MOODS[mood].movie;
  const keywords = await resolveKeywords(recipe.keywords);
  // Asked in one language, so every visitor sees the same photos, and kept for a week, so they stay the same.
  const { results } = await discoverRaw("en", "movie", moodParams(recipe, keywords.map((k) => k.id)), 1, TTL.week);
  return results.flatMap((title) => title.backdrop ?? []);
}

/** One photo for each mood, from the first film in its own list that no earlier mood took. A mood without one keeps a dark card. */
export const getMoodPhotos = cache(async (): Promise<Partial<Record<MoodId, string>>> => {
  const lists = await Promise.all(MOOD_IDS.map((mood) => photosOf(mood).catch(() => [])));
  const taken = new Set<string>();
  return Object.fromEntries(MOOD_IDS.flatMap((mood, i) => {
    const photo = lists[i].find((path) => !taken.has(path));
    if (!photo) return [];
    taken.add(photo);
    return [[mood, photo]];
  }));
});
