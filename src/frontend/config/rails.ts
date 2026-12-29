import type { Locale } from "@/shared/i18n/config";
import { getAwardWinners, getByGenre, getComingSoon, getGems, getLatestEpisodes, getNowPlaying, getPopular, getTopRatedMix, getTrending } from "@/backend/tmdb/lists";
import type { Paged, TitleSummary } from "@/shared/types/title";
import { MOVIE_GENRE } from "@/shared/config/genres";

export interface RailConfig {
  /** Also the key of its name in the dictionaries. */
  id: string;
  /** Where "View all" goes, after the language. */
  href: string;
  /** Wide photos instead of posters. */
  wide?: boolean;
  load: (lang: Locale, page: number) => Promise<Paged<TitleSummary>>;
}

const genre = (id: string, genreId: number): RailConfig => ({
  id,
  href: `/movies?genre=${genreId}`,
  load: (lang, page) => getByGenre(lang, "movie", genreId, page),
});

/** The homepage under the Top 10, in reading order. One film across the full width stands between the two groups. */
export const homeRails: { first: RailConfig[]; second: RailConfig[] } = {
  first: [
    { id: "trending", href: "/trending", load: (lang, page) => getTrending(lang, "all", "week", page) },
    { id: "latest-episodes", href: "/collection/latest-episodes", wide: true, load: getLatestEpisodes },
  ],
  second: [
    { id: "recently-released", href: "/collection/recently-released", load: getNowPlaying },
    { id: "top-rated", href: "/collection/top-rated", load: getTopRatedMix },
  ],
};

/** The rows of Discover. */
export const discoverRails: RailConfig[] = [
  { id: "popular-movies", href: "/collection/popular", load: (lang, page) => getPopular(lang, "movie", page) },
  { id: "popular-tv", href: "/collection/popular?type=tv", load: (lang, page) => getPopular(lang, "tv", page) },
  { id: "coming-soon", href: "/collection/coming-soon", load: getComingSoon },
  genre("action", MOVIE_GENRE.action),
  genre("science-fiction", MOVIE_GENRE.scienceFiction),
  genre("horror", MOVIE_GENRE.horror),
  genre("comedy", MOVIE_GENRE.comedy),
  genre("drama", MOVIE_GENRE.drama),
  genre("animation", MOVIE_GENRE.animation),
  { id: "hidden-gems", href: "/gems", load: (lang, page) => getGems(lang, "movie", { page }) },
  { id: "award-winning", href: "/collection/award-winning", load: getAwardWinners },
];
