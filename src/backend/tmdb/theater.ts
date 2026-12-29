import "server-only";
import type { Locale } from "@/shared/i18n/config";
import type { EpisodeRef } from "@/shared/lib/playback";
import type { Episode, TheaterEpisode, TitleDetails, TitleVideo } from "@/shared/types/title";
import { getEpisodeExtras, getSeason } from "./details";
import { isoDay } from "./lists";

const inOrder = (episodes: Episode[] | undefined) => (episodes ?? []).toSorted((a, b) => a.number - b.number);

/** The episodes before and after one, across the seasons. The specials stand apart: nothing leads into or out of them by itself. */
async function besides(series: TitleDetails, at: EpisodeRef, own: Episode[], lang: Locale) {
  const index = own.findIndex((e) => e.number === at.episode);
  const seasons = series.seasons.filter((s) => s.number > 0 && s.episodeCount > 0).sort((a, b) => a.number - b.number);
  const place = seasons.findIndex((s) => s.number === at.season);
  // Only at the ends of a season is another one needed, and the page does not depend on it.
  const reach = async (step: 1 | -1) => {
    const beside = own[index + step];
    if (beside) return { season: at.season, episode: beside.number, name: beside.name };
    const season = place < 0 ? undefined : seasons[place + step];
    const episode = season && inOrder((await getSeason(series.id, season.number, lang).catch(() => null))?.episodes).at(step === 1 ? 0 : -1);
    return episode ? { season: season.number, episode: episode.number, name: episode.name } : null;
  };
  return Promise.all([reach(-1), reach(1)]);
}

/** Everything the theater shows for one episode, with the official videos in the order they are offered. Null when there is no such episode. */
export async function getTheaterEpisode(series: TitleDetails, at: EpisodeRef, lang: Locale): Promise<TheaterEpisode | null> {
  const season = await getSeason(series.id, at.season, lang);
  const episodes = inOrder(season?.episodes);
  const episode = episodes.find((e) => e.number === at.episode);
  if (!season || !episode) return null;
  const [extras, [previous, next]] = await Promise.all([
    getEpisodeExtras(series.id, at.season, at.episode, lang, series.originalLanguage, Boolean(episode.overview)),
    besides(series, at, episodes, lang),
  ]);
  const isTrailer = (video: TitleVideo) => video.kind === "Trailer" || video.kind === "Teaser";
  const ofSeason = extras.ofSeason.map((video) => ({ ...video, source: "season" as const }));
  const ofSeries = series.videos.map((video) => ({ ...video, source: "series" as const }));
  const seen = new Set<string>();
  // Trailers go before the clips and featurettes of the season and the series.
  const videos = [...extras.ofEpisode.map((video) => ({ ...video, source: "episode" as const })), ...ofSeason.filter(isTrailer), ...ofSeries.filter(isTrailer), ...ofSeason, ...ofSeries].filter((v) => !seen.has(v.key) && seen.add(v.key));
  return {
    at,
    seasonName: season.name,
    episode,
    episodes,
    summary: episode.overview || extras.english || "",
    inEnglish: !episode.overview && Boolean(extras.english),
    waits: !episode.date || episode.date > isoDay(),
    videos,
    art: videos.map((v, i) => (v.source === "series" ? null : episode.still) ?? series.stills[i % Math.max(1, series.stills.length)] ?? series.backdrop),
    previous,
    next,
  };
}
