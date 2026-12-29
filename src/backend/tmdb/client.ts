import "server-only";
import { TmdbError, type TmdbErrorKind } from "./errors";

const DEFAULT_BASE_URL = "https://api.themoviedb.org/3";
const TIMEOUT_MS = 15_000;
const MAX_ATTEMPTS = 3;
const MAX_RETRY_DELAY_MS = 4_000;
/** TMDB documents an upper limit of about 40 requests per second. */
const MAX_CONCURRENT = 20;

/** Cache lifetimes in seconds. TMDB data changes at most daily for most endpoints. */
export const TTL = {
  short: 60 * 10,
  hour: 60 * 60,
  day: 60 * 60 * 24,
  week: 60 * 60 * 24 * 7,
} as const;

export type TmdbParams = Record<string, string | number | boolean | undefined | null>;

let active = 0;
const queue: Array<() => void> = [];

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => queue.push(resolve));
  } else {
    active++;
  }
  try {
    return await task();
  } finally {
    const next = queue.shift();
    if (next) next();
    else active--;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryDelay(response: Response | null, attempt: number): number {
  const header = response?.headers.get("retry-after");
  const seconds = header ? Number(header) : NaN;
  const delay = Number.isFinite(seconds) ? seconds * 1000 : 300 * 2 ** attempt;
  return Math.min(delay, MAX_RETRY_DELAY_MS);
}

function getToken(): string | undefined {
  return (
    process.env.TMDB_ACCESS_TOKEN?.trim() ||
    process.env.TMDB_READ_ACCESS_TOKEN?.trim() ||
    undefined
  );
}

function getApiKey(): string | undefined {
  return process.env.TMDB_API_KEY?.trim() || undefined;
}

export function hasCredentials(): boolean {
  return Boolean(getToken() || getApiKey());
}

/** Takes the token and the key out of a text, as they are, as they stand in an address, and as a parameter or header. */
function withoutSecrets(text: string): string {
  const secrets = [process.env.TMDB_ACCESS_TOKEN, process.env.TMDB_READ_ACCESS_TOKEN, process.env.TMDB_API_KEY]
    .flatMap((value) => (value?.trim() ? [value.trim(), encodeURIComponent(value.trim())] : []));
  return secrets
    .reduce((rest, secret) => rest.replaceAll(secret, "[hidden]"), text)
    .replace(/(api_key["']?\s*[=:]\s*["']?)[^\s&"',|]+/gi, "$1[hidden]")
    .replace(/(bearer\s+)[^\s"',|]+/gi, "$1[hidden]");
}

/** Every error of this file is made here, so none can carry a secret into a log or a page. */
const failure = (kind: TmdbErrorKind, message: string, status?: number) => new TmdbError(kind, withoutSecrets(message), status);

function describeFetchError(error: unknown): string {
  if (!(error instanceof Error)) return "";
  const cause = error.cause as { code?: string; message?: string } | undefined;
  const parts = [error.message, cause?.code, cause?.message].filter(Boolean);
  return parts.length ? `: ${[...new Set(parts)].join(" | ")}` : "";
}

/**
 * The only place in the project that talks to TMDB.
 * It runs on the server, so credentials never reach the browser.
 */
export async function tmdb<T>(path: string, params: TmdbParams = {}, ttl: number = TTL.hour): Promise<T> {
  const token = getToken();
  const apiKey = getApiKey();
  if (!token && !apiKey) {
    throw failure(
      "missing-credentials",
      "Set TMDB_ACCESS_TOKEN (or TMDB_API_KEY) in .env.local and restart the dev server",
    );
  }

  const baseUrl = (process.env.TMDB_API_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${baseUrl}${normalizedPath}`);

  // Sorted so the same request always produces the same cache entry.
  for (const key of Object.keys(params).sort()) {
    const value = params[key];
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  if (!token && apiKey) url.searchParams.set("api_key", apiKey);

  const headers: HeadersInit = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  return withSlot(async () => {
    for (let attempt = 0; ; attempt++) {
      const lastAttempt = attempt === MAX_ATTEMPTS - 1;
      let response: Response | null = null;
      try {
        response = await fetch(url, {
          headers,
          signal: AbortSignal.timeout(TIMEOUT_MS),
          next: { revalidate: ttl },
        });
        if (response.ok) return (await response.json()) as T;
      } catch (error) {
        if (lastAttempt) {
          throw failure(
            "unavailable",
            `TMDB could not be reached for ${normalizedPath}${describeFetchError(error)}`,
          );
        }
        await sleep(retryDelay(null, attempt));
        continue;
      }

      const { status } = response;
      if (status === 401 || status === 403) {
        throw failure("invalid-credentials", "TMDB rejected the configured credentials", status);
      }
      if (status === 404) {
        throw failure("not-found", `TMDB has no resource at ${normalizedPath}`, status);
      }

      const retryable = status === 429 || status >= 500;
      if (!retryable) {
        throw failure("bad-request", `TMDB rejected ${normalizedPath} (${status})`, status);
      }
      if (lastAttempt) {
        throw failure(
          status === 429 ? "rate-limited" : "unavailable",
          `TMDB answered ${status} for ${normalizedPath}`,
          status,
        );
      }
      await sleep(retryDelay(response, attempt));
    }
  });
}