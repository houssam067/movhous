import type { Locale } from "@/shared/i18n/config";
import { watchPath } from "./paths";
import { freeTitle, playableEpisodes, sameEpisode, type EpisodeRef } from "./playback";

/** Whether an episode is in `config/films.ts`, so that our own player has it. */
export function isOurs(id: number, at: EpisodeRef): boolean {
  const free = freeTitle({ type: "tv", id });
  return free?.type === "tv" && playableEpisodes(free).some((ref) => sameEpisode(ref, at));
}

/** Where a press on an episode leads: always `/watch/...` so catalog embeds handle every season & episode. */
export const episodeHref = (lang: Locale, { id, title }: { id: number; title: string }, at: EpisodeRef) =>
  watchPath(lang, { type: "tv", id, title }, at);
