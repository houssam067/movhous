import { NextRequest, NextResponse } from "next/server";

export interface SubtitleTrackResponse {
  id: string;
  label: string;
  lang: string;
  url: string;
  format?: "vtt" | "srt";
}

function toProxyUrl(targetUrl: string): string {
  if (targetUrl.startsWith("/api/subtitles/proxy")) return targetUrl;
  return `/api/subtitles/proxy?url=${encodeURIComponent(targetUrl)}`;
}

function detectFormat(url: string, rawFormat?: unknown): "vtt" | "srt" {
  const fmt = String(rawFormat ?? "").toLowerCase();
  if (fmt === "srt" || url.toLowerCase().includes(".srt")) return "srt";
  return "vtt";
}

async function fetchWyzieTracks(params: {
  type: "movie" | "tv";
  tmdbId?: string;
  imdbId?: string;
  season?: string;
  episode?: string;
}): Promise<SubtitleTrackResponse[]> {
  const apiKey = process.env.WYZIE_API_KEY?.trim();
  const id = params.imdbId || params.tmdbId;
  if (!apiKey || !id) return [];

  const url = new URL("https://sub.wyzie.io/search");
  url.searchParams.set("id", id);
  url.searchParams.set("key", apiKey);
  if (params.type === "tv" && params.season && params.episode) {
    url.searchParams.set("season", params.season);
    url.searchParams.set("episode", params.episode);
  }

  const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
  if (!res.ok) return [];

  const raw = (await res.json()) as unknown;
  const list = Array.isArray(raw) ? raw : [];

  return list
    .map((item, index): SubtitleTrackResponse | null => {
      if (!item || typeof item !== "object") return null;
      const rec = item as Record<string, unknown>;
      const directUrl = String(rec.url ?? rec.file ?? "").trim();
      if (!directUrl) return null;
      const lang = String(rec.language ?? rec.lang ?? "en").trim().toLowerCase();
      const label = String(rec.display ?? rec.label ?? lang.toUpperCase()).trim();
      return {
        id: String(rec.id ?? `wyzie-${lang}-${index}`),
        label: `Wyzie · ${label}`,
        lang,
        url: toProxyUrl(directUrl),
        format: detectFormat(directUrl, rec.format),
      };
    })
    .filter((track): track is SubtitleTrackResponse => track !== null);
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const type = searchParams.get("type") === "tv" ? "tv" : "movie";
  const tmdbId = searchParams.get("tmdbId")?.trim();
  const imdbId = searchParams.get("imdbId")?.trim();
  const season = searchParams.get("season")?.trim();
  const episode = searchParams.get("episode")?.trim();

  if (!tmdbId && !imdbId) {
    return NextResponse.json({ tracks: [] });
  }

  try {
    const wyzieTracks = await fetchWyzieTracks({ type, tmdbId, imdbId, season, episode });
    if (wyzieTracks.length > 0) {
      return NextResponse.json({ tracks: wyzieTracks });
    }
  } catch {
    // Fall through to optional custom upstream if configured.
  }

  const upstreamBase = process.env.SUBTITLES_API_URL?.trim();
  if (!upstreamBase) {
    return NextResponse.json({ tracks: [] });
  }

  try {
    const url = new URL(upstreamBase);
    url.searchParams.set("type", type);
    if (tmdbId) url.searchParams.set("tmdbId", tmdbId);
    if (imdbId) url.searchParams.set("imdbId", imdbId);
    if (type === "tv" && season && episode) {
      url.searchParams.set("season", season);
      url.searchParams.set("episode", episode);
    }

    const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
    if (!res.ok) return NextResponse.json({ tracks: [] });

    const raw = (await res.json()) as { tracks?: SubtitleTrackResponse[] } | SubtitleTrackResponse[];
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.tracks) ? raw.tracks : [];
    const tracks = list
      .filter((t) => Boolean(t?.url && t?.label))
      .map((t) => ({ ...t, url: toProxyUrl(t.url) }));

    return NextResponse.json({ tracks });
  } catch {
    return NextResponse.json({ tracks: [] });
  }
}
