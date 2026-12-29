import { FREE_TITLES, type FreeFilm, type FreeSeries, type Playable, type VideoSource } from "@/shared/config/films";
import type { MediaType } from "@/shared/types/title";

export interface EpisodeRef {
  season: number;
  episode: number;
}

export const freeTitle = (t: { type: MediaType; id: number }): FreeFilm | FreeSeries | undefined =>
  FREE_TITLES.find((f) => f.type === t.type && f.id === t.id);

/** Every episode that can be played, in viewing order. Specials (season 0) come last. */
export function playableEpisodes(series: FreeSeries): EpisodeRef[] {
  const order = (n: number) => (n === 0 ? Infinity : n);
  return Object.entries(series.seasons)
    .flatMap(([season, episodes]) => Object.keys(episodes).map((episode) => ({ season: Number(season), episode: Number(episode) })))
    .sort((a, b) => (a.season === b.season ? a.episode - b.episode : order(a.season) - order(b.season)));
}

export const sameEpisode = (a: EpisodeRef | null | undefined, b: EpisodeRef | null | undefined) =>
  a?.season === b?.season && a?.episode === b?.episode;

export function findPlayable(
  type: MediaType,
  id: number,
  at: EpisodeRef | null,
  imdbId?: string | null,
): Playable | null {
  const title = freeTitle({ type, id });
  if (!title) {
    return {
      sources: [],
      embed: {
        provider: "vaplayer",
        id: String(id),
        tmdbId: id,
        ...(imdbId ? { imdbId } : {}),
        mediaType: type,
        ...(type === "tv" ? { season: at?.season ?? 1, episode: at?.episode ?? 1 } : {}),
      } as Playable["embed"],
      subtitles: {},
    };
  }
  if (title.type === "movie") return at ? null : title;
  return (
    (at && title.seasons[at.season]?.[at.episode]) ?? {
      sources: [],
      embed: {
        provider: "vaplayer",
        id: String(id),
        tmdbId: id,
        ...(imdbId ? { imdbId } : {}),
        mediaType: type,
        season: at?.season ?? 1,
        episode: at?.episode ?? 1,
      } as Playable["embed"],
      subtitles: {},
    }
  );
}

/** Reads ["1", "2"] from an address as season 1, episode 2. Null for anything else. */
export function parseEpisode(parts: string[] | undefined): EpisodeRef | null {
  if (parts?.length !== 2 || !parts.every((p) => /^\d{1,4}$/.test(p))) return null;
  return { season: Number(parts[0]), episode: Number(parts[1]) };
}

/**
 * The order in which sources are tried: the smallest one that fills the wanted height, then the smaller ones from
 * the top, because a slow connection is the usual reason to go on, and the larger ones last.
 */
export function orderSources(sources: VideoSource[], wanted: number, canPlay: (type: string) => boolean): VideoSource[] {
  const usable = sources.filter((s) => canPlay(s.type));
  const list = usable.length ? usable : sources;
  const enough = list.filter((s) => s.height >= wanted).sort((a, b) => a.height - b.height);
  const less = list.filter((s) => s.height < wanted).sort((a, b) => b.height - a.height);
  return [...enough.slice(0, 1), ...less, ...enough.slice(1)];
}