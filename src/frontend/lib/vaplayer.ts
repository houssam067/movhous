export type VaplayerMediaType = "movie" | "tv";
export type SubtitleLang = "ar" | "en";

export interface VaplayerEmbedOptions {
  type: VaplayerMediaType;
  id: string; // IMDb ("tt...") or numeric TMDB ID
  season?: number;
  episode?: number;
  autoplay?: 0 | 1;
  resumeAt?: number;
  primaryColor?: string;
  title?: string;
  lang?: SubtitleLang;
  format?: "numeric" | "code" | "dash" | "query";
}

export function normalizeVaplayerId(rawId: string): string {
  const trimmed = rawId.trim();
  if (/^tt\d+$/i.test(trimmed)) return trimmed.toLowerCase();
  const numeric = trimmed.replace(/\D+/g, "");
  if (!numeric) {
    throw new Error(`Invalid IMDb or TMDB ID: ${rawId}`);
  }
  return numeric;
}

function seasonEpisodeCode(season: number, episode: number): string {
  return `S${String(season).padStart(2, "0")}E${String(episode).padStart(2, "0")}`;
}

export function buildVaplayerEmbedUrl(options: VaplayerEmbedOptions): string {
  const id = normalizeVaplayerId(options.id);
  const season = Math.max(0, Math.floor(options.season ?? 1));
  const episode = Math.max(1, Math.floor(options.episode ?? 1));
  const isImdb = id.startsWith("tt");
  const format = options.format ?? "numeric";

  let path: string;
  const query = new URLSearchParams();

  if (options.type === "movie") {
    if (format === "query") {
      path = "/embed/movie";
      query.set(isImdb ? "imdb" : "tmdb", id);
    } else {
      path = `/embed/movie/${encodeURIComponent(id)}`;
    }
  } else if (format === "query") {
    path = "/embed/tv";
    query.set(isImdb ? "imdb" : "tmdb", id);
    query.set("season", String(season));
    query.set("episode", String(episode));
  } else if (format === "code") {
    path = `/embed/tv/${encodeURIComponent(id)}/${seasonEpisodeCode(season, episode)}`;
  } else if (format === "dash") {
    path = `/embed/tv/${encodeURIComponent(id)}/${season}-${episode}`;
  } else {
    path = `/embed/tv/${encodeURIComponent(id)}/${season}/${episode}`;
  }

  if (options.autoplay !== undefined) query.set("autoplay", String(options.autoplay));
  if (typeof options.resumeAt === "number" && options.resumeAt > 0) {
    query.set("resumeAt", String(Math.floor(options.resumeAt)));
  }
  if (options.primaryColor) query.set("primaryColor", options.primaryColor);
  if (options.title) query.set("title", options.title);
  if (options.lang) query.set("ds_lang", options.lang);

  const qs = query.toString();
  return `https://vaplayer.ru${path}${qs ? `?${qs}` : ""}`;
}
