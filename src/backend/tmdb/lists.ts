import "server-only";
import { tmdbLanguage, type Locale } from "@/shared/i18n/config";
import { AWARD_LIST_ID } from "@/shared/config/collections";
import { gemsCriteria, type GemsCriteria } from "@/shared/config/gems";
import { ANIME, TV_GENRE } from "@/shared/config/genres";
import type { MoodRecipe } from "@/shared/config/moods";
import type { DiscoverFilters } from "@/shared/lib/filters";
import type { Genre, MediaType, Paged, TitleSummary } from "@/shared/types/title";
import { tmdb, TTL, type TmdbParams } from "./client";
import { MAX_PAGE, toPaged, toTitles } from "./normalize";
import type { RawDetails, RawPage, RawTitle } from "./raw";

/** Sorting by rating needs a floor, or titles with one perfect vote would lead. */
export const RATING_SORT_MIN_VOTES = 200;

async function list(path: string, type: MediaType | undefined, params: TmdbParams, ttl?: number): Promise<Paged<TitleSummary>> {
  const raw = await tmdb<RawPage<RawTitle>>(path, params, ttl);
  return toPaged(raw, (results) => toTitles(results, type));
}

/** A day as TMDB writes it, `days` from today. */
export function isoDay(days = 0, now = new Date()): string {
  return new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

export const getTrending = (lang: Locale, type: MediaType | "all" = "all", window: "day" | "week" = "week", page = 1) =>
  list(`/trending/${type}/${window}`, type === "all" ? undefined : type, { language: tmdbLanguage[lang], page });

/** Daily news, talk, reality and soaps fill most of TMDB's popular series. They have no trailers, so they are left out. */
const DAILY_TV = [TV_GENRE.news, TV_GENRE.talk, TV_GENRE.reality, TV_GENRE.soap].join(",");

export const getPopular = (lang: Locale, type: MediaType, page = 1) =>
  type === "movie"
    ? list("/movie/popular", type, { language: tmdbLanguage[lang], page })
    : list("/discover/tv", type, { language: tmdbLanguage[lang], page, include_adult: false, sort_by: "popularity.desc", without_genres: DAILY_TV });

/** How many days an episode counts as new. */
const NEW_EPISODE_DAYS = 7;

/**
 * Popular series with an episode in the last seven days, the newest episode first.
 * The list says which series, and only the details of each one say which episode.
 */
export async function getLatestEpisodes(lang: Locale, page = 1): Promise<Paged<TitleSummary>> {
  const from = isoDay(-NEW_EPISODE_DAYS);
  const today = isoDay(0);
  const found = await list("/discover/tv", "tv", { language: tmdbLanguage[lang], page, include_adult: false, sort_by: "popularity.desc", without_genres: DAILY_TV, "air_date.gte": from, "air_date.lte": today });
  const details = await Promise.allSettled(found.results.map(({ id }) => tmdb<RawDetails>(`/tv/${id}`, { language: tmdbLanguage[lang] })));
  // One series without details is left out. When all of them fail, that is an error and not an empty list.
  const failed = details.find((d) => d.status === "rejected");
  if (failed && details.every((d) => d.status === "rejected")) throw failed.reason;
  const results = found.results.flatMap((title, i) => {
    const d = details[i];
    const last = d.status === "fulfilled" ? d.value.last_episode_to_air : null;
    if (!last?.air_date || !last.season_number || !last.episode_number || last.air_date < from || last.air_date > today) return [];
    return [{ ...title, episode: { season: last.season_number, number: last.episode_number, date: last.air_date } }];
  });
  return { ...found, results: results.toSorted((a, b) => b.episode.date.localeCompare(a.episode.date)) };
}

export const getTopRated = (lang: Locale, type: MediaType, page = 1) =>
  list(`/${type}/top_rated`, type, { language: tmdbLanguage[lang], page }, TTL.day);

/** The best rated films and series, one of each in turn. */
export async function getTopRatedMix(lang: Locale, page = 1): Promise<Paged<TitleSummary>> {
  const [movies, series] = await Promise.all([getTopRated(lang, "movie", page), getTopRated(lang, "tv", page)]);
  return { ...movies, results: movies.results.flatMap((title, i) => [title, ...series.results.slice(i, i + 1)]) };
}

export const getNowPlaying = (lang: Locale, page = 1) =>
  list("/movie/now_playing", "movie", { language: tmdbLanguage[lang], page });

/**
 * Best Picture winners of the Academy Awards. TMDB's API has no awards data, so this reads the public
 * TMDB list kept by its founder, Travis Bell. The page names the source. A list page holds 20 titles.
 */
export async function getAwardWinners(lang: Locale, page = 1): Promise<Paged<TitleSummary>> {
  const raw = await tmdb<{ page: number; total_pages: number; item_count: number; items: RawTitle[] }>(`/list/${AWARD_LIST_ID}`, { language: tmdbLanguage[lang], page }, TTL.day);
  return toPaged({ page: raw.page, total_pages: raw.total_pages, total_results: raw.item_count, results: raw.items }, (items) => toTitles(items, "movie"));
}

/** Films with a release date in the given range of days from today, most popular first. */
const releasedBetween = (lang: Locale, from: number, to: number, page = 1) =>
  list("/discover/movie", "movie", {
    language: tmdbLanguage[lang],
    page,
    include_adult: false,
    sort_by: "popularity.desc",
    "primary_release_date.gte": isoDay(from),
    "primary_release_date.lte": isoDay(to),
  });

/** Films released, or series with an episode, on one day. */
export const getReleasedOn = (lang: Locale, type: MediaType, day: string) => {
  const field = type === "movie" ? "primary_release_date" : "air_date";
  return list(`/discover/${type}`, type, {
    language: tmdbLanguage[lang],
    include_adult: false,
    sort_by: "popularity.desc",
    without_genres: type === "tv" ? DAILY_TV : null,
    [`${field}.gte`]: day,
    [`${field}.lte`]: day,
  });
};

/** The popular films of the next six weeks, soonest first. */
export async function getComingSoon(lang: Locale, page = 1) {
  const result = await releasedBetween(lang, 1, 42, page);
  return { ...result, results: result.results.toSorted((a, b) => (a.date ?? "").localeCompare(b.date ?? "")) };
}

/** TMDB has no "want to see" count, so anticipation is measured by popularity before release. */
export const getMostAnticipated = (lang: Locale, page = 1) => releasedBetween(lang, 43, 420, page);

/**
 * /movie/upcoming also returns films that are already out, so the same list is asked of
 * /discover with exact dates: tomorrow through six months from now.
 */
export const getUpcoming = (lang: Locale, page = 1) => releasedBetween(lang, 1, 183, page);

export function discoverParams(type: MediaType, f: DiscoverFilters, anime = false): TmdbParams {
  const dateField = type === "movie" ? "primary_release_date" : "first_air_date";
  const params: TmdbParams = {
    include_adult: false,
    page: f.page,
    // A comma asks for titles that have both genres.
    with_genres: anime && f.genre ? `${ANIME.genre},${f.genre}` : anime ? ANIME.genre : f.genre,
    "vote_average.gte": f.minRating,
    with_original_language: anime ? ANIME.language : f.language,
    "with_runtime.lte": f.maxRuntime,
    // Titles with an unknown length are stored as 0, so "up to 90 min" must exclude them.
    "with_runtime.gte": f.maxRuntime ? 1 : null,
    [type === "movie" ? "primary_release_year" : "first_air_date_year"]: f.year,
  };
  if (f.sort === "rating") {
    params.sort_by = "vote_average.desc";
    params["vote_count.gte"] = RATING_SORT_MIN_VOTES;
  } else if (f.sort === "date") {
    params.sort_by = `${dateField}.desc`;
    // Newest first means newest released, unless the visitor asked for a specific year.
    if (!f.year) params[`${dateField}.lte`] = isoDay(0);
  } else {
    params.sort_by = "popularity.desc";
  }
  return params;
}

export const discover = (lang: Locale, type: MediaType, filters: DiscoverFilters, anime = false) =>
  list(`/discover/${type}`, type, { ...discoverParams(type, filters, anime), language: tmdbLanguage[lang] });

export const getByGenre = (lang: Locale, type: MediaType, genre: number | string, page = 1) =>
  list(`/discover/${type}`, type, { language: tmdbLanguage[lang], page, include_adult: false, sort_by: "popularity.desc", with_genres: genre });

export async function getGenres(lang: Locale, type: MediaType): Promise<Genre[]> {
  const raw = await tmdb<{ genres: Genre[] }>(`/genre/${type}/list`, { language: tmdbLanguage[lang] }, TTL.week);
  // TMDB leaves some translated names empty.
  return raw.genres.filter((g) => g.name).sort((a, b) => a.name.localeCompare(b.name, lang));
}

/** The popularity limit removes titles after they arrive, so each page of gems is drawn from several of TMDB's. */
const GEM_SOURCE_PAGES = 3;

export async function getGems(lang: Locale, type: MediaType, options: { genre?: number | null; page?: number; criteria?: GemsCriteria } = {}): Promise<Paged<TitleSummary>> {
  const c = options.criteria ?? gemsCriteria(type);
  const page = Math.min(options.page ?? 1, Math.floor(MAX_PAGE / GEM_SOURCE_PAGES));
  const source = (sourcePage: number) =>
    list(`/discover/${type}`, type, {
      language: tmdbLanguage[lang],
      page: sourcePage,
      include_adult: false,
      sort_by: "vote_average.desc",
      with_genres: options.genre,
      "vote_average.gte": c.minRating,
      "vote_count.gte": c.minVotes,
      "vote_count.lte": c.maxVotes,
    }, TTL.day);
  const start = (page - 1) * GEM_SOURCE_PAGES + 1;
  const pages = await Promise.all(Array.from({ length: GEM_SOURCE_PAGES }, (_, i) => source(start + i)));
  return {
    page,
    totalPages: Math.ceil(pages[0].totalPages / GEM_SOURCE_PAGES),
    totalResults: pages[0].totalResults,
    // Between two requests a title can move to the next page, so each is kept once.
    results: [...new Map(pages.flatMap((p) => p.results).map((t) => [t.id, t])).values()].filter((t) => t.popularity <= c.maxPopularity),
  };
}

/** Finds the TMDB id of a keyword by its exact name. Unknown names give null and are skipped. */
async function keywordId(name: string): Promise<{ id: number; name: string } | null> {
  const raw = await tmdb<RawPage<{ id: number; name: string }>>("/search/keyword", { query: name }, TTL.week);
  return raw.results.find((k) => k.name.trim().toLowerCase() === name) ?? null;
}

export async function resolveKeywords(names: string[] = []) {
  const found = await Promise.all(names.map(keywordId));
  return found.filter((k) => k !== null);
}

export interface MoodOverrides {
  genre?: number | null;
  minRating?: number | null;
  maxRuntime?: number | null;
}

/**
 * Turns a mood recipe into /discover parameters. The visitor's own choices are combined with it:
 * the stricter rating and runtime win, and a chosen genre replaces the mood's genre list
 * (results are then checked against the mood, see `fitsMood`).
 */
export function moodParams(recipe: MoodRecipe | null, keywordIds: number[], own: MoodOverrides = {}): TmdbParams {
  const maxRuntime = Math.min(recipe?.maxRuntime ?? Infinity, own.maxRuntime ?? Infinity);
  const limited = Number.isFinite(maxRuntime);
  return {
    include_adult: false,
    sort_by: "popularity.desc",
    with_genres: own.genre ?? recipe?.genres.join("|"),
    without_genres: recipe?.withoutGenres?.filter((g) => g !== own.genre).join(","),
    with_keywords: keywordIds.join("|"),
    "vote_average.gte": Math.max(recipe?.minRating ?? 0, own.minRating ?? 0) || null,
    "vote_count.gte": recipe?.minVotes ?? 100,
    "with_runtime.gte": recipe?.minRuntime ?? (limited ? 1 : null),
    "with_runtime.lte": limited ? maxRuntime : null,
  };
}

/** True when a title has at least one of the mood's genres. */
export const fitsMood = (recipe: MoodRecipe | null, title: TitleSummary) =>
  !recipe || title.genreIds.some((g) => recipe.genres.includes(g));

export const discoverRaw = (lang: Locale, type: MediaType, params: TmdbParams, page = 1, ttl?: number) =>
  list(`/discover/${type}`, type, { ...params, language: tmdbLanguage[lang], page }, ttl);
