/** TMDB genre ids, as returned by /genre/movie/list and /genre/tv/list. */
export const MOVIE_GENRE = {
  action: 28, adventure: 12, animation: 16, comedy: 35, crime: 80, documentary: 99, drama: 18, family: 10751,
  fantasy: 14, history: 36, horror: 27, music: 10402, mystery: 9648, romance: 10749, scienceFiction: 878,
  thriller: 53, war: 10752,
} as const;

export const TV_GENRE = {
  actionAdventure: 10759, animation: 16, comedy: 35, crime: 80, documentary: 99, drama: 18, family: 10751,
  kids: 10762, mystery: 9648, news: 10763, reality: 10764, sciFiFantasy: 10765, soap: 10766, talk: 10767, warPolitics: 10768,
} as const;

/** Anime is no genre of its own on TMDB. Here it means animation that was made in Japanese. */
export const ANIME = { genre: MOVIE_GENRE.animation, language: "ja" } as const;
