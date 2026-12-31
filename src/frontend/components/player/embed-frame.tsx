"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Embed, SubtitleLang } from "@/shared/config/films";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";
import {
  catalogEmbedCandidates,
  embedUrl,
  type EmbedCandidate,
  type VaplayerSubtitleOptions,
} from "@/shared/lib/embeds";
import type { EpisodeRef } from "@/shared/lib/playback";

interface Props {
  title: CardTitle;
  episode: EpisodeRef | null;
  name: string;
  embed: Embed;
  fallbackIds?: readonly string[];
  at: number;
  subtitles: SubtitleLang | null;
  subtitle?: VaplayerSubtitleOptions | null;
  autoplay?: 0 | 1;
  primaryColor?: string;
  selectedUrl?: string | null;
  onCandidatesChange?: (candidates: EmbedCandidate[]) => void;
  onSelectCandidate?: (candidate: EmbedCandidate) => void;
}

const PROGRESS_STORAGE_PREFIX = "movhous:embed-progress:";

export function EmbedFrame({
  title,
  episode,
  name,
  embed,
  fallbackIds,
  at,
  subtitles,
  subtitle = null,
  autoplay = 1,
  primaryColor = "#e50914",
  selectedUrl,
  onCandidatesChange,
  onSelectCandidate,
}: Props) {
  const { t } = useI18n();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [index, setIndex] = useState(0);

  const initialAtRef = useRef<number>(at);
  const fallbackKey = (fallbackIds ?? []).filter(Boolean).join(",");
  const stableFallbackIds = useMemo(
    () => (fallbackKey ? fallbackKey.split(",") : undefined),
    [fallbackKey],
  );

  const subUrl = subtitle?.subUrl ?? null;
  const subLabel = subtitle?.subLabel ?? null;
  const subLang = subtitle?.subLang ?? null;
  const subDefault = subtitle?.subDefault ?? false;
  const dsLang = subtitle?.dsLang ?? null;

  const stableSubtitle = useMemo<VaplayerSubtitleOptions | null>(() => {
    if (!subUrl && !subLabel && !subLang && !subDefault && !dsLang) return null;
    return { subUrl, subLabel, subLang, subDefault, dsLang };
  }, [subUrl, subLabel, subLang, subDefault, dsLang]);

  useEffect(() => {
    initialAtRef.current = at;
  }, [title.type, title.id, episode?.season, episode?.episode]);

  const candidates = useMemo(
    () =>
      catalogEmbedCandidates(embed, {
        mediaType: episode ? "tv" : "movie",
        season: episode?.season,
        episode: episode?.episode,
        at: initialAtRef.current,
        subtitles,
        autoplay,
        primaryColor,
        title: name,
        fallbackIds: stableFallbackIds,
        subtitle: stableSubtitle,
      }),
    [
      embed,
      episode?.season,
      episode?.episode,
      subtitles,
      autoplay,
      primaryColor,
      name,
      stableFallbackIds,
      stableSubtitle,
    ],
  );

  useEffect(() => {
    setIndex(0);
  }, [
    embed.provider,
    embed.id,
    episode?.season,
    episode?.episode,
    subUrl,
    subLabel,
    subLang,
    subDefault,
    dsLang,
  ]);

  useEffect(() => {
    onCandidatesChange?.(candidates);
  }, [candidates, onCandidatesChange]);

  useEffect(() => {
    if (!selectedUrl || !candidates.length) return;
    const matchIndex = candidates.findIndex((c) => c.url === selectedUrl);
    if (matchIndex >= 0 && matchIndex !== index) {
      setIndex(matchIndex);
    }
  }, [selectedUrl, candidates, index]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== "object" || data.type !== "PLAYER_EVENT") return;
      const payload = data.data as
        | {
          player_status?: string;
          player_progress?: number;
          player_info?: { imdb?: string | null; tmdb?: string | number | null };
        }
        | undefined;
      if (!payload) return;

      if (payload.player_status === "playing" && typeof payload.player_progress === "number") {
        const keyId = payload.player_info?.imdb || payload.player_info?.tmdb || title.id;
        try {
          localStorage.setItem(`${PROGRESS_STORAGE_PREFIX}${keyId}`, String(payload.player_progress));
        } catch { }
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [title.id]);

  const active = candidates[index];
  const src =
    selectedUrl && candidates.some((c) => c.url === selectedUrl)
      ? selectedUrl
      : active?.url ??
      embedUrl(
        embed,
        { at: initialAtRef.current, subtitles },
        {
          mediaType: episode ? "tv" : "movie",
          season: episode?.season,
          episode: episode?.episode,
          autoplay,
          primaryColor,
          title: name,
          tmdbId: embed.tmdbId ?? title.id,
          imdbId: embed.imdbId ?? stableFallbackIds?.[0] ?? null,
          subtitle: stableSubtitle,
        },
      );

  const frameKey = `${embed.provider}:${title.type}:${title.id}:${episode?.season ?? 0}:${episode?.episode ?? 0}:${subUrl ?? ""}:${dsLang ?? ""}`;

  useEffect(() => {
    const match = candidates.find((c) => c.url === src);
    if (match) onSelectCandidate?.(match);
  }, [candidates, onSelectCandidate, src]);

  return (
    <div className="absolute inset-0 bg-black">
      <iframe
        ref={iframeRef}
        key={frameKey}
        src={src}
        title={fmt(t.film.player, { name })}
        className="size-full border-0"
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}
