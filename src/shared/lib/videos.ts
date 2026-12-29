import type { TitleVideo, VideoKind } from "@/shared/types/title";

const KIND_RANK: Record<VideoKind, number> = { Trailer: 0, Teaser: 1, Clip: 2, Featurette: 3, Other: 4 };

const NAMED_TRAILER = /trailer|bande[- ]annonce/i;

/**
 * Best trailer first. In order of importance:
 * kind (trailer, teaser, clip, ...), then official, then the visitor's language, then a name that says
 * "trailer" (TMDB also files review spots and event promos as trailers), then newest.
 */
export function rankVideos(videos: TitleVideo[], language: string): TitleVideo[] {
  const seen = new Set<string>();
  return videos
    .filter((v) => !seen.has(v.key) && seen.add(v.key))
    .sort(
      (a, b) =>
        KIND_RANK[a.kind] - KIND_RANK[b.kind] ||
        Number(b.official) - Number(a.official) ||
        Number(b.language === language) - Number(a.language === language) ||
        Number(NAMED_TRAILER.test(b.name)) - Number(NAMED_TRAILER.test(a.name)) ||
        (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""),
    );
}

/** The video to open with: the requested one if it exists, otherwise the best one. */
export function selectVideo(ranked: TitleVideo[], requestedKey?: string): TitleVideo | null {
  return ranked.find((v) => v.key === requestedKey) ?? ranked[0] ?? null;
}
