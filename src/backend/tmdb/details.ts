import "server-only";
import { cache } from "react";
import { tmdbLanguage, type Locale } from "@/shared/i18n/config";
import { rankLogos } from "@/shared/lib/logo";
import { rankVideos } from "@/shared/lib/videos";
import type { Episode, MediaType, PersonDetails, Season, SeasonSummary, TitleDetails, TitleVideo } from "@/shared/types/title";
import { tmdb, TTL } from "./client";
import { isTmdbError } from "./errors";
import { bestKnown, ratingOf, toCast, toCrew, toFilmography, toTitle, toTitles, toVideos, yearOf } from "./normalize";
import type { RawDetails, RawEpisode, RawPerson, RawSeason, RawVideo } from "./raw";
import { toWatch } from "./watch";

export type TitleDetailsWithIds = TitleDetails & { imdbId?: string | null };

/** One still per video tile is enough. */
const MAX_STILLS = 12;

/** Optional extras must not take the page down with them. */
async function optional<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch {
    return null;
  }
}

/**
 * TMDB returns videos in one language per request. Trailers often exist only in English or in the
 * film's own language, so those are asked for when the first list has no trailer.
 */
async function getVideos(type: MediaType, id: number, lang: Locale, first: RawVideo[] | undefined, original: string): Promise<TitleVideo[]> {
  let videos = toVideos(first);
  for (const language of new Set(["en-US", original])) {
    if (videos.some((v) => v.kind === "Trailer")) break;
    if (!language || language === tmdbLanguage[lang] || language === lang) continue;
    const more = await optional(tmdb<{ results?: RawVideo[] }>(`/${type}/${id}/videos`, { language }, TTL.hour));
    videos = videos.concat(toVideos(more?.results));
  }
  return rankVideos(videos, lang);
}

/** TMDB writes the numbers of Arabic seasons and episodes in two ways. The site writes all of them as 1, 2, 3. */
const plainDigits = (text: string) => text.replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x660));

function toSeason(raw: RawSeason): SeasonSummary {
  return {
    number: raw.season_number,
    name: plainDigits(raw.name ?? ""),
    episodeCount: raw.episode_count ?? 0,
    year: yearOf(raw.air_date),
    poster: raw.poster_path ?? null,
    overview: raw.overview?.trim() ?? "",
  };
}

/** `cache` shares one result between a page and its metadata. Returns null when TMDB has no such title. */
export const getTitle = cache(async (type: MediaType, id: number, lang: Locale): Promise<TitleDetailsWithIds | null> => {
  let raw: RawDetails;
  try {
    raw = await tmdb<RawDetails>(`/${type}/${id}`, {
      language: tmdbLanguage[lang],
      append_to_response: `${type === "movie" ? "credits" : "aggregate_credits"},videos,images,similar,recommendations,keywords,watch/providers,external_ids`,
      // "null" is TMDB's code for artwork without any lettering. The languages are for the logos.
      include_image_language: [...new Set([lang, "en", "null"])].join(","),
    });
  } catch (error) {
    if (isTmdbError(error, "not-found")) return null;
    throw error;
  }
  const base = toTitle(raw, type);
  if (!base) return null;

  const [videos, english] = await Promise.all([
    getVideos(type, id, lang, raw.videos?.results, base.originalLanguage),
    base.overview || lang === "en" ? null : optional(tmdb<RawDetails>(`/${type}/${id}`, { language: "en-US" })),
  ]);

  const credits = type === "movie" ? raw.credits : raw.aggregate_credits;
  const directors = (credits?.crew ?? []).filter((c) => c.job === "Director");
  const leads = type === "movie" ? directors : (raw.created_by ?? []);
  const genres = (raw.genres ?? []).filter((g) => g.name);
  const rawImdb = raw.external_ids?.imdb_id?.trim();
  const imdbId = rawImdb && /^tt\d+$/i.test(rawImdb) ? rawImdb.toLowerCase() : null;

  return {
    ...base,
    imdbId,
    overview: base.overview || english?.overview?.trim() || "",
    overviewIsFallback: !base.overview && Boolean(english?.overview),
    genreIds: genres.map((g) => g.id),
    genres,
    keywords: (raw.keywords?.keywords ?? raw.keywords?.results ?? []).map((k) => k.name),
    tagline: raw.tagline?.trim() ?? "",
    runtime: (type === "movie" ? raw.runtime : raw.episode_run_time?.[0] || raw.last_episode_to_air?.runtime) || null,
    status: raw.status ?? null,
    companies: (raw.production_companies ?? []).map((c) => c.name),
    cast: toCast(credits?.cast),
    leads: leads.map((p) => ({ id: p.id, name: p.name, role: "", profile: p.profile_path ?? null })),
    crew: toCrew(credits?.crew),
    videos,
    watch: toWatch(raw["watch/providers"], lang),
    stills: (raw.images?.backdrops ?? []).filter((i) => !i.iso_639_1).map((i) => i.file_path).filter((path) => path !== base.backdrop).slice(0, MAX_STILLS),
    plainPoster: raw.images?.posters?.find((i) => !i.iso_639_1)?.file_path ?? null,
    logos: rankLogos(raw.images?.logos, lang),
    similar: toTitles(raw.similar?.results, type),
    recommended: toTitles(raw.recommendations?.results, type),
    seasonCount: raw.number_of_seasons ?? null,
    episodeCount: raw.number_of_episodes ?? null,
    seasons: (raw.seasons ?? []).map(toSeason),
  };
});

const toEpisode = (e: RawEpisode): Episode => ({
  id: e.id,
  number: e.episode_number,
  name: plainDigits(e.name ?? ""),
  overview: e.overview?.trim() ?? "",
  date: e.air_date || null,
  runtime: e.runtime || null,
  still: e.still_path ?? null,
  rating: ratingOf(e.vote_average, e.vote_count),
  votes: e.vote_count ?? 0,
});

/**
 * The official videos of one episode and of its season, best first, and the English summary when there is none in
 * the visitor's language. All of it is extra: what fails is left out.
 */
export const getEpisodeExtras = cache(async (seriesId: number, season: number, number: number, lang: Locale, original: string, summary: boolean) => {
  const path = `/tv/${seriesId}/season/${season}`;
  const query = { language: tmdbLanguage[lang], include_video_language: [...new Set([lang, "en", original])].filter(Boolean).join(",") };
  const videos = async (of: string) => rankVideos(toVideos((await optional(tmdb<{ results?: RawVideo[] }>(`${of}/videos`, query)))?.results), lang);
  const [ofEpisode, ofSeason, english] = await Promise.all([
    videos(`${path}/episode/${number}`),
    videos(path),
    summary || lang === "en" ? null : optional(tmdb<RawEpisode>(`${path}/episode/${number}`, { language: "en-US" })),
  ]);
  return { ofEpisode, ofSeason, english: english?.overview?.trim() ?? "" };
});

export const getSeason = cache(async (seriesId: number, number: number, lang: Locale): Promise<Season | null> => {
  try {
    const raw = await tmdb<RawSeason & { episodes?: RawEpisode[] }>(`/tv/${seriesId}/season/${number}`, { language: tmdbLanguage[lang] });
    const episodes: Episode[] = (raw.episodes ?? []).map(toEpisode);
    return { ...toSeason(raw), episodeCount: episodes.length, episodes };
  } catch (error) {
    if (isTmdbError(error, "not-found")) return null;
    throw error;
  }
});

export const getPerson = cache(async (id: number, lang: Locale): Promise<PersonDetails | null> => {
  let raw: RawPerson;
  try {
    raw = await tmdb<RawPerson>(`/person/${id}`, { language: tmdbLanguage[lang], append_to_response: "combined_credits" }, TTL.day);
  } catch (error) {
    if (isTmdbError(error, "not-found")) return null;
    throw error;
  }
  const own = raw.biography?.trim() ?? "";
  const english = own || lang === "en" ? null : await optional(tmdb<RawPerson>(`/person/${id}`, { language: "en-US" }, TTL.day));
  const crew = raw.combined_credits?.crew ?? [];
  const directing = toFilmography(crew.filter((c) => c.job === "Director"));
  const acting = toFilmography(raw.combined_credits?.cast ?? []);
  const directed = new Set(directing.map((t) => `${t.type}-${t.id}`));
  return {
    id: raw.id,
    name: raw.name,
    biography: own || english?.biography?.trim() || "",
    biographyIsFallback: !own && Boolean(english?.biography),
    profile: raw.profile_path ?? null,
    department: raw.known_for_department ?? "",
    birthday: raw.birthday || null,
    deathday: raw.deathday || null,
    birthplace: raw.place_of_birth || null,
    bestKnown: bestKnown(raw.known_for_department === "Directing" && directing.length ? directing : acting),
    acting,
    directing,
    otherCrew: toFilmography(crew.filter((c) => c.job !== "Director")).filter((t) => !directed.has(`${t.type}-${t.id}`)),
  };
});