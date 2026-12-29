import type { RawLogo } from "@/shared/lib/logo";
import type { WatchKind } from "@/shared/types/title";

/** The parts of TMDB's responses this project reads. Fields are optional because TMDB omits or nulls many of them. */

export interface RawTitle {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string | null;
  first_air_date?: string | null;
  overview?: string | null;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  genre_ids?: number[];
  original_language?: string;
  adult?: boolean;
}

export interface RawPage<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export interface RawVideo {
  key: string;
  name: string;
  site: string;
  type: string;
  official?: boolean;
  iso_639_1?: string;
  published_at?: string;
  /** Lines of the picture: 360 to 2160. */
  size?: number;
}

export interface RawCredit {
  id: number;
  name: string;
  profile_path?: string | null;
  character?: string;
  job?: string;
  department?: string;
  order?: number;
  roles?: { character?: string; episode_count?: number }[];
  jobs?: { job?: string; episode_count?: number }[];
}

export interface RawSeason {
  season_number: number;
  name?: string;
  episode_count?: number;
  air_date?: string | null;
  poster_path?: string | null;
  overview?: string | null;
}

export interface RawEpisode {
  id: number;
  episode_number: number;
  name?: string;
  overview?: string | null;
  air_date?: string | null;
  runtime?: number | null;
  still_path?: string | null;
  vote_average?: number;
  vote_count?: number;
}

export type RawWatchProvider = { provider_id: number; provider_name: string; logo_path?: string | null; display_priority?: number };

export interface RawWatchProviders {
  /** By country code. */
  results?: Record<string, { link?: string } & Partial<Record<WatchKind, RawWatchProvider[]>>>;
}

interface RawImage {
  file_path: string;
  /** Missing on artwork without lettering. */
  iso_639_1?: string | null;
}

export interface RawExternalIds {
  imdb_id?: string | null;
}

export interface RawDetails extends RawTitle {
  genres?: { id: number; name: string }[];
  tagline?: string | null;
  runtime?: number | null;
  episode_run_time?: number[];
  last_episode_to_air?: { name?: string; runtime?: number | null; season_number?: number; episode_number?: number; air_date?: string | null } | null;
  next_episode_to_air?: { name?: string; season_number?: number; episode_number?: number; air_date?: string | null } | null;
  status?: string;
  production_companies?: { name: string }[];
  created_by?: { id: number; name: string; profile_path?: string | null }[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  seasons?: RawSeason[];
  credits?: { cast?: RawCredit[]; crew?: RawCredit[] };
  aggregate_credits?: { cast?: RawCredit[]; crew?: RawCredit[] };
  videos?: { results?: RawVideo[] };
  images?: { backdrops?: RawImage[]; posters?: RawImage[]; logos?: RawLogo[] };
  "watch/providers"?: RawWatchProviders;
  external_ids?: RawExternalIds;
  similar?: RawPage<RawTitle>;
  recommendations?: RawPage<RawTitle>;
  /** Movies use `keywords`, series use `results`. */
  keywords?: { keywords?: { name: string }[]; results?: { name: string }[] };
}

export interface RawPerson {
  id: number;
  media_type?: string;
  name: string;
  profile_path?: string | null;
  known_for_department?: string;
  known_for?: RawTitle[];
  biography?: string;
  birthday?: string | null;
  deathday?: string | null;
  place_of_birth?: string | null;
  combined_credits?: {
    cast?: (RawTitle & { character?: string })[];
    crew?: (RawTitle & { job?: string })[];
  };
}
