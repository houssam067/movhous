import type { MediaType } from "@/shared/types/title";

export interface ApiSubtitleTrack {
  id: string;
  label: string;
  lang: string;
  url: string;
  format?: "vtt" | "srt";
}

export async function fetchApiSubtitles(params: {
  type: MediaType;
  tmdbId: number;
  imdbId?: string | null;
  season?: number | null;
  episode?: number | null;
  signal?: AbortSignal;
}): Promise<ApiSubtitleTrack[]> {
  const query = new URLSearchParams({
    type: params.type,
    tmdbId: String(params.tmdbId),
  });
  if (params.imdbId) query.set("imdbId", params.imdbId);
  if (params.type === "tv" && params.season != null && params.episode != null) {
    query.set("season", String(params.season));
    query.set("episode", String(params.episode));
  }

  const res = await fetch(`/api/subtitles?${query}`, { signal: params.signal });
  if (!res.ok) {
    console.warn(`[subtitles] /api/subtitles returned ${res.status}`);
    return [];
  }

  const data = (await res.json()) as { tracks?: ApiSubtitleTrack[] };
  return Array.isArray(data.tracks) ? data.tracks.filter((t) => Boolean(t?.url)) : [];
}
