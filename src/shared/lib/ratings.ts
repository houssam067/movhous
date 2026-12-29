/** The ratings map of a series: its colours, averages and best episodes. */

export interface RatedEpisode {
  number: number;
  name: string;
  date: string | null;
  /** Null without votes, and before the episode has aired. */
  rating: number | null;
  votes: number;
  aired: boolean;
}

export interface RatedSeason {
  number: number;
  average: number | null;
  episodes: RatedEpisode[];
}

export interface RatingsMap {
  seasons: RatedSeason[];
  /** How many seasons there are. `seasons` can hold only the first ones. */
  total: number;
  best: { season: number; number: number; name: string; rating: number } | null;
  bestSeason: { number: number; average: number } | null;
}

/**
 * From low to high. The colours get lighter at every step, so they can be told apart without seeing hues, and none is
 * close to the red of the buttons. The steps are narrower from 7 on, where most episodes are.
 */
export const SCALE = [
  { from: 0, color: "#492e7f", text: "#ffffff" },
  { from: 6, color: "#3c509b", text: "#ffffff" },
  { from: 7, color: "#2270a8", text: "#ffffff" },
  { from: 7.5, color: "#089bb4", text: "#080808" },
  { from: 8, color: "#32bea9", text: "#080808" },
  { from: 8.5, color: "#84dd88", text: "#080808" },
  { from: 9, color: "#f2e867", text: "#080808" },
] as const;

export const stepOf = (rating: number) => SCALE.findLast((step) => rating >= step.from) ?? SCALE[0];

const oneDecimal = (value: number) => Math.round(value * 10) / 10;

/** Of the episodes that have a rating. Null when none has. */
export function averageOf(episodes: Pick<RatedEpisode, "rating">[]): number | null {
  const rated = episodes.flatMap((e) => (e.rating === null ? [] : [e.rating]));
  return rated.length ? oneDecimal(rated.reduce((a, b) => a + b, 0) / rated.length) : null;
}

/** One or two votes say little, so "best" needs this many. */
export const ENOUGH_VOTES = 5;
/** With fewer episodes to compare, nothing is called the best. */
export const ENOUGH_EPISODES = 3;

const trusted = (episode: RatedEpisode) => episode.rating !== null && episode.votes >= ENOUGH_VOTES;

/** The best episode and season. On a tie the one with more votes, then the earlier one. */
export function bestOf(seasons: RatedSeason[]): Pick<RatingsMap, "best" | "bestSeason"> {
  const episodes = seasons.flatMap((s) => s.episodes.filter(trusted).map((e) => ({ ...e, season: s.number, rating: e.rating! })));
  const [top] = episodes.length >= ENOUGH_EPISODES ? episodes.toSorted((a, b) => b.rating - a.rating || b.votes - a.votes) : [];
  const ranked = seasons.flatMap((s) => {
    const known = s.episodes.filter(trusted);
    return s.average !== null && known.length >= ENOUGH_EPISODES ? [{ number: s.number, average: s.average, votes: known.reduce((sum, e) => sum + e.votes, 0) }] : [];
  });
  const [season] = ranked.length > 1 ? ranked.toSorted((a, b) => b.average - a.average || b.votes - a.votes) : [];
  return {
    best: top ? { season: top.season, number: top.number, name: top.name, rating: top.rating } : null,
    bestSeason: season ? { number: season.number, average: season.average } : null,
  };
}

/** With less than a fifth of the aired episodes rated, the map would be a wall of dashes. */
export function worthShowing(seasons: RatedSeason[]): boolean {
  const aired = seasons.flatMap((s) => s.episodes.filter((e) => e.aired));
  const rated = aired.filter((e) => e.rating !== null).length;
  return rated > 0 && rated >= aired.length / 5;
}

/** Up to this many episodes a season is one line with a column for each number. */
export const MAX_COLUMNS = 30;
/** Longer seasons are cut into lines of this many. */
export const LINE = 20;

export interface MapLine<T> { season: number; first: boolean; cells: (T | null)[] }

/**
 * The lines of the map. Null leaves a column empty, for a number TMDB does not list. When one season is too long, all of
 * them are cut into lines, and `columns` is null because a column no longer stands for one number.
 */
export function linesOf<T extends { number: number }>(seasons: { number: number; episodes: T[] }[]): { columns: number | null; lines: MapLine<T>[] } {
  // Some series count on from season to season, so the highest number can be far above the length.
  const highest = Math.max(0, ...seasons.map((s) => s.episodes.reduce((max, e) => Math.max(max, e.number), 0)));
  if (highest <= MAX_COLUMNS) {
    return {
      columns: highest,
      lines: seasons.map((s) => {
        const byNumber = new Map(s.episodes.map((e) => [e.number, e]));
        return { season: s.number, first: true, cells: Array.from({ length: highest }, (_, i) => byNumber.get(i + 1) ?? null) };
      }),
    };
  }
  return {
    columns: null,
    lines: seasons.flatMap((s) => Array.from({ length: Math.ceil(s.episodes.length / LINE) }, (_, i) => ({ season: s.number, first: i === 0, cells: s.episodes.slice(i * LINE, (i + 1) * LINE) }))),
  };
}
