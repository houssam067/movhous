import type { SavedTitle } from "./library";
import type { EpisodeRef } from "./playback";
import type { TitleSummary } from "@/shared/types/title";

/** Only what a card shows, so pages do not send unused data to the browser. */
export type CardTitle = Omit<SavedTitle, "savedAt">;

export const toCard = ({ type, id, title, year, poster, backdrop, rating }: TitleSummary): CardTitle => ({ type, id, title, year, poster, backdrop, rating });

/** The episode a card of a new-episodes list stands for. */
export const cardEpisode = ({ episode }: TitleSummary): EpisodeRef | undefined => episode && { season: episode.season, episode: episode.number };
