import type { TitleLogo } from "@/shared/lib/logo";

export type MediaType = "movie" | "tv";

/** A movie or series in the shape the interface uses, whatever TMDB endpoint it came from. */
export interface TitleSummary {
  type: MediaType;
  id: number;
  title: string;
  originalTitle: string;
  date: string | null;
  year: number | null;
  overview: string;
  poster: string | null;
  backdrop: string | null;
  /** null when nobody has voted yet, so "0.0" is never shown as a real rating. */
  rating: number | null;
  votes: number;
  popularity: number;
  genreIds: number[];
  /** ISO 639-1 code. */
  originalLanguage: string;
  /** Only in lists about new episodes. */
  episode?: LatestEpisode;
}

/** The latest episode of a series. */
export interface LatestEpisode {
  season: number;
  number: number;
  date: string;
}

export interface Genre {
  id: number;
  name: string;
}

export interface Paged<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  results: T[];
}

export interface PersonCredit {
  id: number;
  name: string;
  role: string;
  profile: string | null;
}

export type VideoKind = "Trailer" | "Teaser" | "Clip" | "Featurette" | "Other";

export interface TitleVideo {
  key: string;
  name: string;
  kind: VideoKind;
  official: boolean;
  language: string;
  publishedAt: string | null;
  hd?: boolean;
}

export interface SeasonSummary {
  number: number;
  name: string;
  episodeCount: number;
  year: number | null;
  poster: string | null;
  overview: string;
}

export interface Episode {
  id: number;
  number: number;
  name: string;
  overview: string;
  date: string | null;
  runtime: number | null;
  still: string | null;
  rating: number | null;
  votes: number;
}

export interface Season extends SeasonSummary {
  episodes: Episode[];
}

/** TMDB's names for the ways to watch: with a subscription, for free, with ads, for rent and for sale. */
export type WatchKind = "flatrate" | "free" | "ads" | "rent" | "buy";

export interface WatchCountry {
  /** ISO 3166-1 code. */
  code: string;
  name: string;
  /** Ids of the services, the most used first. */
  offers: Partial<Record<WatchKind, number[]>>;
}

export interface WatchInfo {
  providers: Record<number, { name: string; logo: string | null }>;
  countries: WatchCountry[];
}

export interface TitleDetails extends TitleSummary {
  genres: Genre[];
  keywords: string[];
  tagline: string;
  /** True when the synopsis is not available in the visitor's language. */
  overviewIsFallback: boolean;
  /** Minutes. For series this is a typical episode. */
  runtime: number | null;
  status: string | null;
  companies: string[];
  cast: PersonCredit[];
  /** Directors for movies, creators for series. */
  leads: PersonCredit[];
  crew: PersonCredit[];
  videos: TitleVideo[];
  watch: WatchInfo;
  /** Artwork without lettering, besides the main backdrop. */
  stills: string[];
  /** A poster without lettering, so the hero can set its own title over it on tall screens. */
  plainPoster: string | null;
  /** Its own lettering, the most fitting first. */
  logos: TitleLogo[];
  similar: TitleSummary[];
  recommended: TitleSummary[];
  seasonCount: number | null;
  episodeCount: number | null;
  seasons: SeasonSummary[];
}

export interface PersonSummary {
  type: "person";
  id: number;
  name: string;
  profile: string | null;
  department: string;
  knownFor: string[];
}

export interface FilmographyEntry extends TitleSummary {
  role: string;
}

export interface PersonDetails {
  id: number;
  name: string;
  biography: string;
  biographyIsFallback: boolean;
  profile: string | null;
  department: string;
  birthday: string | null;
  deathday: string | null;
  birthplace: string | null;
  /** The best known titles of the person's main job. */
  bestKnown: FilmographyEntry[];
  acting: FilmographyEntry[];
  directing: FilmographyEntry[];
  otherCrew: FilmographyEntry[];
}

export type SearchResult = TitleSummary | PersonSummary;

/** What the theater shows for one episode. */
export interface TheaterEpisode {
  at: { season: number; episode: number };
  seasonName: string;
  episode: Episode;
  /** The whole season, in order. */
  episodes: Episode[];
  summary: string;
  /** TMDB has the summary only in English. */
  inEnglish: boolean;
  /** Not aired yet. */
  waits: boolean;
  /** Each with what it belongs to, so that it is never taken for the episode. */
  videos: (TitleVideo & { source: "episode" | "season" | "series" })[];
  /** One picture per video. */
  art: (string | null)[];
  previous: { season: number; episode: number; name: string } | null;
  next: { season: number; episode: number; name: string } | null;
}
