import type { CatalogEmbedProvider, Embed, EmbedProvider, SubtitleLang } from "@/shared/config/films";
import type { EpisodeRef } from "@/shared/lib/playback";
import type { MediaType } from "@/shared/types/title";

export interface ProviderCatalogEntry {
  id: CatalogEmbedProvider;
  name: string;
  movieEmbedTemplate: string;
  episodeEmbedTemplate: string;
  enabled: boolean;
}

export const AUTHORIZED_PROVIDER_CATALOGS: readonly ProviderCatalogEntry[] = [
  { id: "vidapi", name: "VidAPI", movieEmbedTemplate: "https://vaplayer.ru/embed/movie/{tmdbId}", episodeEmbedTemplate: "https://vaplayer.ru/embed/tv/{tmdbId}/{season}/{episode}", enabled: true },
  { id: "vidlink", name: "VidLink", movieEmbedTemplate: "https://vidlink.pro/movie/{tmdbId}?primaryColor=f2295b", episodeEmbedTemplate: "https://vidlink.pro/tv/{tmdbId}/{season}/{episode}", enabled: true },
  { id: "embed-su", name: "Embed.su", movieEmbedTemplate: "https://embed.su/embed/movie/{tmdbId}", episodeEmbedTemplate: "https://embed.su/embed/tv/{tmdbId}/{season}/{episode}", enabled: true },
  { id: "vidsrc", name: "VidSrc", movieEmbedTemplate: "https://vidsrc.io/embed/movie/{tmdbId}", episodeEmbedTemplate: "https://vidsrc.io/embed/tv/{tmdbId}/{season}/{episode}", enabled: true },
  { id: "autoembed", name: "AutoEmbed", movieEmbedTemplate: "https://player.autoembed.app/embed/movie/{tmdbId}", episodeEmbedTemplate: "https://player.autoembed.app/embed/tv/{tmdbId}/{season}/{episode}", enabled: true },
  { id: "superembed", name: "SuperEmbed", movieEmbedTemplate: "https://multiembed.mov/directstream.php?video_id={tmdbId}&tmdb=1", episodeEmbedTemplate: "https://multiembed.mov/directstream.php?video_id={tmdbId}&tmdb=1&s={season}&e={episode}", enabled: true },
  { id: "vidsrc-me", name: "VidSrc.me", movieEmbedTemplate: "https://vidsrc.me/embed/movie?tmdb={tmdbId}", episodeEmbedTemplate: "https://vidsrc.me/embed/tv?tmdb={tmdbId}&season={season}&episode={episode}", enabled: true },
  { id: "vidsrc-cc", name: "VidSrc.cc", movieEmbedTemplate: "https://vidsrc.cc/v2/embed/movie/{tmdbId}", episodeEmbedTemplate: "https://vidsrc.cc/v2/embed/tv/{tmdbId}/{season}/{episode}", enabled: true },
  { id: "vidsrc-net", name: "VidSrc.net", movieEmbedTemplate: "https://vidsrc.net/embed/movie?tmdb={tmdbId}", episodeEmbedTemplate: "https://vidsrc.net/embed/tv?tmdb={tmdbId}&season={season}&episode={episode}", enabled: true },
  { id: "yapgrid", name: "YapGrid", movieEmbedTemplate: "https://yapgrid.com/embed/movie/{tmdbId}", episodeEmbedTemplate: "https://yapgrid.com/embed/tv/{tmdbId}/{season}/{episode}", enabled: true },
  { id: "autoembed-cc", name: "AutoEmbed.cc", movieEmbedTemplate: "https://player.autoembed.cc/embed/movie/{imdbId}", episodeEmbedTemplate: "https://player.autoembed.cc/embed/tv/{imdbId}/{season}/{episode}", enabled: true },
  { id: "smashystream", name: "SmashyStream", movieEmbedTemplate: "https://player.smashy.stream/movie/{tmdbId}", episodeEmbedTemplate: "https://player.smashy.stream/tv/{tmdbId}?s={season}&e={episode}", enabled: true },
];

export interface EmbedCheckContext {
  type: MediaType;
  episode: EpisodeRef | null;
}

export interface VaplayerSubtitleOptions {
  subUrl?: string | null;
  subLabel?: string | null;
  subLang?: string | null;
  subDefault?: boolean;
  dsLang?: string | null;
}

export interface VaplayerSeriesOptions {
  mediaType?: MediaType;
  season?: number;
  episode?: number;
  autoplay?: 0 | 1;
  primaryColor?: string;
  title?: string;
  tmdbId?: string | number | null;
  imdbId?: string | null;
  subtitle?: VaplayerSubtitleOptions | null;
}

export interface EmbedCandidate {
  provider: EmbedProvider;
  label: string;
  url: string;
}

export type VaplayerCandidate = EmbedCandidate;

const ID_RE = /^(?:tt\d+|\d+)$/i;

function normalizeId(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed || !ID_RE.test(trimmed)) return null;
  return trimmed.toLowerCase().startsWith("tt") ? trimmed.toLowerCase() : trimmed;
}

export function resolveCatalogEmbedUrl(
  entry: ProviderCatalogEntry,
  options: {
    mediaType: MediaType;
    tmdbId?: string | number | null;
    imdbId?: string | null;
    season?: number;
    episode?: number;
  },
): string | null {
  const tmdbId = normalizeId(options.tmdbId);
  const imdbId = normalizeId(options.imdbId);
  const template = options.mediaType === "tv" ? entry.episodeEmbedTemplate : entry.movieEmbedTemplate;

  if (template.includes("{imdbId}") && !imdbId) return null;
  if (template.includes("{tmdbId}") && !tmdbId) return null;

  const season = String(Math.max(1, Math.floor(options.season ?? 1)));
  const episode = String(Math.max(1, Math.floor(options.episode ?? 1)));

  return template
    .replaceAll("{tmdbId}", encodeURIComponent(tmdbId ?? ""))
    .replaceAll("{imdbId}", encodeURIComponent(imdbId ?? ""))
    .replaceAll("{season}", season)
    .replaceAll("{episode}", episode);
}

function buildVaplayerUrl(
  id: string,
  { at, subtitles }: { at: number; subtitles: SubtitleLang | null },
  extra: VaplayerSeriesOptions = {},
): string {
  const mediaType = extra.mediaType ?? "movie";
  const season = Math.max(0, Math.floor(extra.season ?? 1));
  const episode = Math.max(1, Math.floor(extra.episode ?? 1));
  const path =
    mediaType === "tv"
      ? `/embed/tv/${encodeURIComponent(id)}/${season}/${episode}`
      : `/embed/movie/${encodeURIComponent(id)}`;

  const query = new URLSearchParams();
  query.set("autoplay", String(extra.autoplay ?? 1));
  if (at >= 1) query.set("resumeAt", String(Math.floor(at)));
  if (extra.primaryColor) query.set("primaryColor", extra.primaryColor);
  if (extra.title) query.set("title", extra.title);

  const sub = extra.subtitle;
  if (sub?.subUrl) {
    query.set("sub_url", sub.subUrl);
    if (sub.subLabel) query.set("sub_label", sub.subLabel);
    if (sub.subLang) query.set("sub_lang", sub.subLang);
    if (sub.subDefault) query.set("sub_default", "true");
  }

  const langCode = sub?.dsLang ?? (subtitles === "ar" || subtitles === "en" ? subtitles : null);
  if (langCode) query.set("ds_lang", langCode);

  return `https://vaplayer.ru${path}?${query}`;
}

export function catalogEmbedCandidates(
  embed: Embed,
  options: {
    mediaType: MediaType;
    season?: number;
    episode?: number;
    at: number;
    subtitles: SubtitleLang | null;
    autoplay?: 0 | 1;
    primaryColor?: string;
    title?: string;
    fallbackIds?: readonly (string | null | undefined)[];
    subtitle?: VaplayerSubtitleOptions | null;
  },
): EmbedCandidate[] {
  const normalizedEmbedId = normalizeId(embed.id);
  const fallbackImdb =
    normalizeId(embed.imdbId) ??
    (options.fallbackIds ?? []).map(normalizeId).find((v): v is string => Boolean(v?.startsWith("tt"))) ??
    null;
  const tmdbId =
    normalizeId(embed.tmdbId) ??
    (normalizedEmbedId && !normalizedEmbedId.startsWith("tt") ? normalizedEmbedId : null);

  const list: EmbedCandidate[] = [];
  const seen = new Set<string>();

  const push = (provider: EmbedProvider, label: string, url: string | null) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    list.push({ provider, label, url });
  };

  if (embed.provider === "vaplayer" || embed.provider === "vidapi") {
    const primary = fallbackImdb ?? tmdbId ?? embed.id;
    push(
      "vaplayer",
      `VidAPI (${primary})`,
      buildVaplayerUrl(primary, options, {
        mediaType: options.mediaType,
        season: options.season,
        episode: options.episode,
        autoplay: options.autoplay,
        primaryColor: options.primaryColor,
        title: options.title,
        subtitle: options.subtitle,
      }),
    );
  }

  for (const entry of AUTHORIZED_PROVIDER_CATALOGS) {
    if (!entry.enabled || entry.id === "vidapi") continue;
    const url = resolveCatalogEmbedUrl(entry, {
      mediaType: options.mediaType,
      tmdbId,
      imdbId: fallbackImdb,
      season: options.season,
      episode: options.episode,
    });
    push(entry.id, entry.name, url);
  }

  return list;
}

export const EMBED_ORIGINS: Record<EmbedProvider, { name: string; origin: string; id: RegExp }> = {
  youtube: { name: "YouTube", origin: "https://www.youtube-nocookie.com", id: /^[\w-]{11}$/ },
  vimeo: { name: "Vimeo", origin: "https://player.vimeo.com", id: /^\d+$/ },
  vaplayer: { name: "VAPlayer", origin: "https://vaplayer.ru", id: ID_RE },
  vidsrc: { name: "VidSrc", origin: "https://vidsrc.io", id: ID_RE },
  "vidsrc-me": { name: "VidSrc.me", origin: "https://vidsrc.me", id: ID_RE },
  "embed-su": { name: "Embed.su", origin: "https://embed.su", id: ID_RE },
  "vidsrc-cc": { name: "VidSrc.cc", origin: "https://vidsrc.cc", id: ID_RE },
  "vidsrc-net": { name: "VidSrc.net", origin: "https://vidsrc.net", id: ID_RE },
  vidlink: { name: "VidLink", origin: "https://vidlink.pro", id: ID_RE },
  vidapi: { name: "VidAPI", origin: "https://vaplayer.ru", id: ID_RE },
  yapgrid: { name: "YapGrid", origin: "https://yapgrid.com", id: ID_RE },
  autoembed: { name: "AutoEmbed", origin: "https://player.autoembed.app", id: ID_RE },
  "autoembed-cc": { name: "AutoEmbed.cc", origin: "https://player.autoembed.cc", id: ID_RE },
  smashystream: { name: "SmashyStream", origin: "https://player.smashy.stream", id: ID_RE },
  superembed: { name: "SuperEmbed", origin: "https://multiembed.mov", id: ID_RE },
};

export const EMBED_ADAPTERS = EMBED_ORIGINS;

export function embedUrl(
  embed: Embed,
  options: { at: number; subtitles: SubtitleLang | null },
  vaplayerExtra?: VaplayerSeriesOptions,
): string {
  if (embed.provider === "youtube") {
    const query = new URLSearchParams({ playsinline: "1", rel: "0" });
    if (options.at >= 1) query.set("start", String(Math.floor(options.at)));
    if (options.subtitles) {
      query.set("cc_load_policy", "1");
      query.set("cc_lang_pref", options.subtitles);
    }
    return `https://www.youtube-nocookie.com/embed/${embed.id}?${query}`;
  }
  if (embed.provider === "vimeo") {
    return `https://player.vimeo.com/video/${embed.id}?dnt=1${options.subtitles ? `&texttrack=${options.subtitles}` : ""}${options.at >= 1 ? `#t=${Math.floor(options.at)}s` : ""}`;
  }
  if (embed.provider === "vaplayer") {
    return buildVaplayerUrl(embed.id, options, vaplayerExtra);
  }
  const entry = AUTHORIZED_PROVIDER_CATALOGS.find((c) => c.id === embed.provider);
  const resolved = entry
    ? resolveCatalogEmbedUrl(entry, {
      mediaType: vaplayerExtra?.mediaType ?? embed.mediaType ?? "movie",
      tmdbId: vaplayerExtra?.tmdbId ?? embed.tmdbId ?? embed.id,
      imdbId: vaplayerExtra?.imdbId ?? embed.imdbId,
      season: vaplayerExtra?.season ?? embed.season,
      episode: vaplayerExtra?.episode ?? embed.episode,
    })
    : null;
  return resolved ?? buildVaplayerUrl(embed.id, options, vaplayerExtra);
}

export async function embedExists(_embed: Embed, _context?: EmbedCheckContext): Promise<boolean> {
  return true;
}