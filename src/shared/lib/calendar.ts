/** Days are written as TMDB writes them, "2026-12-27", and counted in UTC, so no time zone can move one. */
const DAY_MS = 86_400_000;

export const WEEKS_BACK = 8;
export const WEEKS_AHEAD = 26;

const toDay = (time: number) => new Date(time).toISOString().slice(0, 10);
const toTime = (day: string) => Date.parse(`${day}T00:00:00Z`);

export const addDays = (day: string, count: number) => toDay(toTime(day) + count * DAY_MS);

/** The Monday of the week a day belongs to. */
export function mondayOf(day: string): string {
  const weekday = new Date(toTime(day)).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

/** A real day: "2026-02-30" is refused, although Date would turn it into March 2. */
function isDay(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = toTime(value);
  return !Number.isNaN(time) && toDay(time) === value;
}

/** Reads ?week=. Anything that is not a day within reach gives the current week. */
export function parseWeek(value: string | undefined, today: string): string {
  const current = mondayOf(today);
  if (!isDay(value)) return current;
  const week = mondayOf(value);
  return week < addDays(current, -7 * WEEKS_BACK) || week > addDays(current, 7 * WEEKS_AHEAD) ? current : week;
}

export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));

/** The weeks before and after, or null at the end of the calendar. */
export function weekLinks(monday: string, today: string) {
  const reachable = (week: string) => (parseWeek(week, today) === week ? week : null);
  return { previous: reachable(addDays(monday, -7)), next: reachable(addDays(monday, 7)) };
}

interface AiredEpisode {
  season_number?: number;
  episode_number?: number;
  air_date?: string | null;
}

/** The episode TMDB dates to exactly this day. Otherwise null: which one it is must not be guessed. */
export function episodeOn(day: string, ...known: (AiredEpisode | null | undefined)[]): { season: number; number: number } | null {
  const found = known.find((e) => e?.air_date === day && e.season_number && e.episode_number);
  return found ? { season: found.season_number!, number: found.episode_number! } : null;
}
