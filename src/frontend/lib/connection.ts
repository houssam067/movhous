export type ConnectionState = "fast" | "ok" | "slow" | "offline";

/**
 * Limits in milliseconds for the answer to one small request. Below 150 a page feels immediate; from 400 on, each
 * picture and page is waited for.
 */
export const FAST_BELOW = 150;
export const SLOW_FROM = 400;

/** An answer that takes longer than this counts as lost. */
export const GIVE_UP_MS = 5_000;

export interface Connection {
  state: ConnectionState;
  /** null while offline. */
  ms: number | null;
  /** How many slow results came in a row. */
  slowInARow: number;
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return Math.round(sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2);
}

/**
 * The next state from one round of measurements; null is a request without an answer. "Slow" needs two slow rounds in
 * a row, so that one hiccup does not change the sign. Before the first good result there is nothing to keep, so it shows.
 */
export function nextConnection(before: Connection | null, samples: (number | null)[], online: boolean): Connection {
  const answers = samples.filter((s) => s !== null);
  const ms = median(answers);
  if (!online || ms === null) return { state: "offline", ms: null, slowInARow: 0 };
  if (ms < SLOW_FROM) return { state: ms < FAST_BELOW ? "fast" : "ok", ms, slowInARow: 0 };
  const slowInARow = (before?.slowInARow ?? 0) + 1;
  const keep = slowInARow < 2 && (before?.state === "fast" || before?.state === "ok");
  return { state: keep ? "ok" : "slow", ms, slowInARow };
}
