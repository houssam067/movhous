"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Scene } from "@/frontend/components/motion/scene";
import { EmbedFrame } from "@/frontend/components/player/embed-frame";
import { PlayerMenu } from "@/frontend/components/player/player-menu";
import { stageFrame, StageCover } from "@/frontend/components/player/stage-cover";
import { readExternalCues, useSubtitles } from "@/frontend/components/player/use-subtitles";
import { watchAside, watchDetails, watchGrid, watchStage } from "@/frontend/components/player/watch-grid";
import { WatchSwitches } from "@/frontend/components/player/watch-switches";
import { button, chip, iconButton } from "@/frontend/components/ui/button";
import { Icon, type IconName } from "@/frontend/components/ui/icons";
import { SUBTITLE_LANGS, type Playable, type VideoSource } from "@/shared/config/films";
import { useHydrated } from "@/frontend/hooks/use-stored-value";
import { playerSettings, savePlayerSettings, saveWatching, usePlayerSettings, watchingOf } from "@/frontend/hooks/use-watching";
import { fmt, formatClock } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { fetchApiSubtitles, type ApiSubtitleTrack } from "@/frontend/lib/api-subtitles";
import type { CardTitle } from "@/shared/lib/card";
import { filmWorkerReady } from "@/frontend/lib/film-worker";
import { EMBED_ADAPTERS, type EmbedCandidate, type VaplayerSubtitleOptions } from "@/shared/lib/embeds";
import { orderSources, sameEpisode, type EpisodeRef } from "@/shared/lib/playback";
import { subtitleChoice } from "@/frontend/lib/player-settings";
import type { Cue } from "@/frontend/lib/subtitles";
import { imageSrc, tmdbImageUrl } from "@/shared/lib/tmdb-image";
import { isFinished } from "@/shared/lib/watching";

export interface EpisodeLink extends EpisodeRef {
  href: string;
  label: string;
}

interface Props {
  title: CardTitle;
  imdbId?: string | null;
  name: string;
  line: string | null;
  playable: Playable;
  episode: EpisodeRef | null;
  previous: EpisodeLink | null;
  next: EpisodeLink | null;
  aside: ReactNode;
  children: ReactNode;
}

const SKIP_SECONDS = 10;
const SAVE_EVERY_SECONDS = 5;
const HIDE_AFTER_MS = 3000;
const GIVE_UP_MS = 35_000;
const NEXT_EPISODE_SECONDS = 10;
const SLOW_MBPS = 5;
const MAX_WAITS = 3;

function wantedHeight(stage: HTMLElement | null): number {
  const chosen = playerSettings().quality;
  if (chosen) return chosen;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; downlink?: number } };
  if (connection?.saveData) return 240;
  const most = (connection?.downlink ?? 10) < SLOW_MBPS ? 480 : 1080;
  return Math.min(most, (stage?.clientHeight ?? 480) * Math.min(2, window.devicePixelRatio));
}

type PhoneVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

const topControl =
  "inline-flex min-h-11 items-center gap-2.5 rounded-md px-2.5 font-bold transition-colors hover:bg-white/15 max-sm:min-w-11 max-sm:justify-center";
const DOUBLE_TAP_MS = 320;
const ownsKeys = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest("input:not([data-seek]), textarea, select, [contenteditable]") !== null;

function ControlButton({
  icon,
  label,
  onClick,
  className = "",
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button type="button" className={`${iconButton} ${className}`} aria-label={label} title={label} onClick={onClick}>
      <Icon name={icon} className="size-6" />
    </button>
  );
}

export function FilmPlayer({ title, imdbId, name, line, playable, episode, previous, next, aside, children }: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const waiting = useRef<{ rest: VideoSource[]; at: number; play: boolean }>({ rest: [], at: 0, play: false });
  const lastSaved = useRef(0);
  const waits = useRef(0);
  const tap = useRef({ at: 0, side: 0, touch: false });
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const { embed } = playable;
  const [outside, setOutside] = useState<number | null>(embed && !playable.sources.length ? 0 : null);
  const ownSubtitles = outside === null || embed?.provider !== "vaplayer";
  const [servers, setServers] = useState<EmbedCandidate[]>([]);
  const [activeServerUrl, setActiveServerUrl] = useState<string | null>(null);
  const [subtitleConfig, setSubtitleConfig] = useState<VaplayerSubtitleOptions | null>(null);
  const [uploadedCues, setUploadedCues] = useState<Cue[] | null>(null);
  const [apiTracks, setApiTracks] = useState<ApiSubtitleTrack[]>([]);
  const [apiLoading, setApiLoading] = useState(false);
  const [selectedApiTrack, setSelectedApiTrack] = useState<ApiSubtitleTrack | null>(null);
  const [apiCues, setApiCues] = useState<Cue[] | null>(null);
  const [opened, setOpened] = useState(false);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [source, setSource] = useState("");
  const [resumedAt, setResumedAt] = useState(0);
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const [menu, setMenu] = useState<"subtitles" | "settings" | null>(null);
  const [jump, setJump] = useState<{ side: number; n: number } | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  const height = playable.sources.find((s) => s.src === source)?.height ?? 0;
  const settings = usePlayerSettings();
  const hydrated = useHydrated();
  const available = SUBTITLE_LANGS.filter((code) => playable.subtitles[code]);
  const subtitleLang = hydrated
    ? selectedApiTrack
      ? selectedApiTrack.lang.toLowerCase().startsWith("ar")
        ? "ar"
        : "en"
      : subtitleChoice(settings.subtitles, available, navigator.languages)
    : null;
  const embedLang = hydrated && embed ? subtitleChoice(settings.subtitles, SUBTITLE_LANGS, navigator.languages) : null;
  const subtitleFile = subtitleLang ? playable.subtitles[subtitleLang]?.file ?? null : null;
  const activeCustomCues = uploadedCues ?? apiCues;
  const subtitles = useSubtitles(
    video,
    subtitleLang,
    subtitleFile,
    (subtitleFile && settings.subtitleDelays[subtitleFile]) || 0,
    activeCustomCues,
    selectedApiTrack && !activeCustomCues ? selectedApiTrack.url : null,
  );
  const reading = subtitleLang !== null && (started || subtitles.lines.length > 0);
  const rowControl = `max-sm:w-10 pointer-coarse:hidden ${reading ? "[@container_player_(max-height:40rem)]:inline-flex!" : ""}`;

  useEffect(() => {
    const controller = new AbortController();
    setApiTracks([]);
    setSelectedApiTrack(null);
    setApiCues(null);
    setUploadedCues(null);
    setSubtitleConfig(null);
    setApiLoading(true);

    void fetchApiSubtitles({
      type: title.type,
      tmdbId: title.id,
      imdbId,
      season: episode?.season,
      episode: episode?.episode,
      signal: controller.signal,
    })
      .then((tracks) => setApiTracks(tracks))
      .catch(() => { })
      .finally(() => setApiLoading(false));

    return () => controller.abort();
  }, [title.type, title.id, imdbId, episode?.season, episode?.episode]);

  const handleSelectApiTrack = useCallback(async (track: ApiSubtitleTrack | null) => {
    setSelectedApiTrack(track);
    setUploadedCues(null);
    if (!track) {
      setApiCues(null);
      return;
    }
    setSubtitleConfig({
      subUrl: track.url,
      subLabel: track.label,
      subLang: track.lang,
      subDefault: true,
      dsLang: track.lang,
    });
    setActiveServerUrl(null);
    try {
      const cues = await readExternalCues(track.url);
      setApiCues(cues);
      savePlayerSettings({ subtitles: track.lang.toLowerCase().startsWith("ar") ? "ar" : "en" });
    } catch {
      setApiCues(null);
    }
  }, []);

  const handleApplySubtitleConfig = useCallback((config: VaplayerSubtitleOptions | null) => {
    setSubtitleConfig(config);
    setActiveServerUrl(null);
    if (!config) {
      setSelectedApiTrack(null);
      setApiCues(null);
      return;
    }
    if (config.dsLang === "ar" || config.dsLang === "en") {
      savePlayerSettings({ subtitles: config.dsLang });
    }
  }, []);

  const handleCandidatesChange = useCallback((next: EmbedCandidate[]) => {
    setServers(next);
    setActiveServerUrl((current) => (current && next.some((c) => c.url === current) ? current : next[0]?.url ?? null));
  }, []);

  const handleSelectServer = useCallback((candidate: EmbedCandidate) => {
    setActiveServerUrl(candidate.url);
    setOutside((prev) => prev ?? 0);
    setMenu(null);
  }, []);

  const open = useCallback((list: VideoSource[], at: number, play: boolean) => {
    const el = video.current;
    if (!el || !list.length) return;
    waiting.current = { rest: list.slice(1), at, play };
    waits.current = 0;
    el.src = list[0].src;
    el.load();
  }, []);

  const save = (el: HTMLVideoElement) => {
    if (!(el.duration > 0) || !el.currentTime) return;
    lastSaved.current = el.currentTime;
    saveWatching({
      title,
      episode,
      next: next && { season: next.season, episode: next.episode },
      time: el.currentTime,
      duration: el.duration,
    });
  };
  const saveOnLeave = useEffectEvent((el: HTMLVideoElement) => save(el));

  const start = useEffectEvent((at: number, play: boolean) => {
    const el = video.current;
    if (!el) return;
    open(orderSources(playable.sources, wantedHeight(stage.current), (type) => el.canPlayType(type) !== ""), at, play);
  });

  const prepare = useEffectEvent(() => filmWorkerReady(playable.sources));

  const begin = useEffectEvent((play: boolean) => {
    const el = video.current!;
    const { volume, muted } = playerSettings();
    el.volume = volume;
    el.muted = muted;
    const kept = watchingOf(title);
    start(kept && sameEpisode(kept.episode, episode) ? kept.time : 0, play);
  });

  useEffect(() => {
    const el = video.current!;
    let left = false;
    const play = navigator.userActivation?.hasBeenActive ?? false;
    void prepare().then(() => !left && begin(play));
    const onHide = () => saveOnLeave(el);
    window.addEventListener("pagehide", onHide);
    return () => {
      left = true;
      window.removeEventListener("pagehide", onHide);
      saveOnLeave(el);
      el.removeAttribute("src");
      el.load();
    };
  }, []);

  const nextSource = useCallback(() => {
    const el = video.current;
    const { rest, at, play } = waiting.current;
    if (rest.length) return open(rest, el?.currentTime || at, play || Boolean(el && !el.paused));
    waiting.current.at = el?.currentTime || at;
    el?.pause();
    setFailed(true);
    setBusy(false);
    setPlaying(false);
  }, [open]);

  useEffect(() => {
    if (outside !== null || failed || ended || (opened && !busy && !playing)) return;
    const timer = setTimeout(nextSource, GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [outside, opened, busy, playing, ended, time, failed, source, nextSource]);

  const retry = () => {
    const el = video.current;
    if (!el) return;
    setFailed(false);
    setBusy(true);
    open(orderSources(playable.sources, wantedHeight(stage.current), (type) => el.canPlayType(type) !== ""), waiting.current.at, true);
  };

  const setQuality = (quality: number | null) => {
    savePlayerSettings({ quality });
    const el = video.current;
    if (!el) return;
    const list = orderSources(playable.sources, wantedHeight(stage.current), (type) => el.canPlayType(type) !== "");
    if (list[0].src !== el.getAttribute("src")) open(list, el.currentTime, !el.paused);
  };

  const togglePlay = useCallback(() => {
    const el = video.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => { });
    else el.pause();
  }, []);

  const seek = useCallback((to: number) => {
    const el = video.current;
    if (!el || !(el.duration > 0)) return;
    el.currentTime = Math.min(Math.max(0, to), el.duration);
    setTime(el.currentTime);
  }, []);
  const skip = useCallback((by: number) => seek((video.current?.currentTime ?? 0) + by), [seek]);

  const setVolume = useCallback((volume: number) => {
    const el = video.current;
    if (!el) return;
    el.volume = Math.min(1, Math.max(0, Math.round(volume * 100) / 100));
    el.muted = el.volume === 0;
    savePlayerSettings({ volume: el.volume, muted: el.muted });
  }, []);
  const toggleMute = useCallback(() => {
    const el = video.current;
    if (!el) return;
    el.muted = !el.muted;
    if (!el.muted && el.volume === 0) el.volume = 0.5;
    savePlayerSettings({ muted: el.muted, volume: el.volume });
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (!stage.current?.requestFullscreen) return (video.current as PhoneVideo | null)?.webkitEnterFullscreen?.();
    void stage.current
      .requestFullscreen()
      .then(() => {
        const orientation = screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> };
        return orientation?.lock?.("landscape");
      })
      .catch(() => { });
  }, []);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === stage.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const wake = useCallback(() => {
    setIdle(false);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setIdle(true), HIDE_AFTER_MS);
  }, []);
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const go = useCallback(
    (to: EpisodeLink | null) => {
      if (to) router.replace(to.href);
    },
    [router],
  );

  useEffect(() => {
    if (countdown === null || !next) return;
    const timer = setTimeout(() => (countdown > 1 ? setCountdown(countdown - 1) : go(next)), 1000);
    return () => clearTimeout(timer);
  }, [countdown, next, go]);

  const cycleSubtitles = useEffectEvent(() => {
    const options = [...available, null];
    setSelectedApiTrack(null);
    setApiCues(null);
    setSubtitleConfig(null);
    savePlayerSettings({ subtitles: options[(options.indexOf(subtitleLang) + 1) % options.length] ?? "off" });
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || ownsKeys(event.target)) return;
      const episodes = { n: () => go(next), p: () => go(previous) };
      const actions: Record<string, () => void> =
        outside !== null
          ? episodes
          : {
            ...episodes,
            k: togglePlay,
            m: toggleMute,
            f: toggleFullscreen,
            c: () => cycleSubtitles(),
            arrowleft: () => skip(-SKIP_SECONDS),
            arrowright: () => skip(SKIP_SECONDS),
          };
      const own = event.target === document.body || event.target === stage.current;
      if (own && outside === null) actions[" "] = togglePlay;
      if (outside === null && (event.target === stage.current || document.fullscreenElement)) {
        actions.arrowup = () => setVolume((video.current?.volume ?? 1) + 0.1);
        actions.arrowdown = () => setVolume((video.current?.volume ?? 1) - 0.1);
      }
      if (event.key === "Escape") return setMenu(null);
      const action = actions[event.key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      action();
      wake();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, next, outside, previous, setVolume, skip, toggleFullscreen, toggleMute, togglePlay, wake]);

  const { muted, volume } = settings;
  const hidden = idle && playing && !menu;
  const percent = (value: number) => `${duration ? (value / duration) * 100 : 0}%`;

  return (
    <div className={watchGrid}>
      <div className="min-w-0">
        <Scene type={title.type} id={title.id}>
          <div
            ref={stage}
            role="region"
            aria-label={fmt(t.film.player, { name })}
            tabIndex={-1}
            data-playing={playing || undefined}
            className={`stage player outline-none ${stageFrame} ${watchStage} ${opened ? "stage-open" : ""} ${hidden ? "cursor-none" : ""}`}
            onPointerMove={(event) => event.pointerType === "mouse" && wake()}
            onFocus={wake}
          >
            <video
              ref={video}
              playsInline
              preload="metadata"
              poster={title.backdrop ? tmdbImageUrl(imageSrc("backdrop", title.backdrop), 1280) : undefined}
              className="absolute inset-0 size-full bg-black object-contain"
              onClick={(event) => {
                if (menu) return setMenu(null);
                const touch = (event.nativeEvent as PointerEvent).pointerType === "touch";
                const box = event.currentTarget.getBoundingClientRect();
                const across = (event.clientX - box.left) / box.width;
                const side = across < 1 / 3 ? -1 : across > 2 / 3 ? 1 : 0;
                const twice = touch && side !== 0 && side === tap.current.side && event.timeStamp - tap.current.at < DOUBLE_TAP_MS;
                tap.current = { at: event.timeStamp, side, touch };
                if (twice && opened && !failed && !ended) {
                  skip(side * SKIP_SECONDS);
                  setJump((before) => ({ side, n: (before?.n ?? 0) + 1 }));
                  return wake();
                }
                if (!touch) togglePlay();
                else if (hidden) wake();
                else setIdle(true);
              }}
              onDoubleClick={() => !tap.current.touch && toggleFullscreen()}
              onLoadStart={(event) => {
                setSource(event.currentTarget.getAttribute("src") ?? "");
                setBusy(true);
              }}
              onLoadedMetadata={(event) => {
                const el = event.currentTarget;
                const { at, play } = waiting.current;
                setDuration(el.duration);
                el.playbackRate = playerSettings().speed;
                if (at && !isFinished(at, el.duration)) {
                  el.currentTime = at;
                  setTime(at);
                  if (!opened) setResumedAt(at);
                }
                setOpened(true);
                setFailed(false);
                setBusy(false);
                if (play) el.play().catch(() => { });
              }}
              onError={nextSource}
              onPlay={() => {
                waiting.current.play = true;
                setStarted(true);
                setPlaying(true);
                setEnded(false);
                setCountdown(null);
                wake();
              }}
              onPause={(event) => {
                waiting.current.play = false;
                setPlaying(false);
                save(event.currentTarget);
              }}
              onWaiting={(event) => {
                setBusy(true);
                const smaller = (waiting.current.rest[0]?.height ?? Infinity) < height;
                if (!event.currentTarget.seeking && started && settings.quality === null && smaller && ++waits.current >= MAX_WAITS)
                  nextSource();
              }}
              onPlaying={() => setBusy(false)}
              onSeeked={() => setBusy(false)}
              onTimeUpdate={(event) => {
                const now = event.currentTarget.currentTime;
                setTime(now);
                if (Math.abs(now - lastSaved.current) >= SAVE_EVERY_SECONDS) save(event.currentTarget);
              }}
              onProgress={(event) => {
                const { buffered, currentTime } = event.currentTarget;
                for (let i = 0; i < buffered.length; i++)
                  if (buffered.start(i) <= currentTime && buffered.end(i) >= currentTime) setLoaded(buffered.end(i));
              }}
              onEnded={(event) => {
                setPlaying(false);
                setEnded(true);
                save(event.currentTarget);
                if (next && settings.autoplayNext) setCountdown(NEXT_EPISODE_SECONDS);
              }}
            />

            {jump && (
              <div
                key={jump.n}
                aria-hidden="true"
                onAnimationEnd={() => setJump(null)}
                className={`player-jump pointer-events-none absolute inset-y-0 z-5 flex w-1/3 flex-col items-center justify-center gap-1 text-sm font-bold ${jump.side < 0 ? "left-0" : "right-0"}`}
              >
                <span className="grid size-16 place-items-center rounded-full bg-ink/70">
                  <Icon name={jump.side < 0 ? "rewind" : "forward"} className="size-8" />
                </span>
              </div>
            )}

            {busy && opened && !failed && (
              <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="sr-only">{t.film.buffering}</span>
                <span aria-hidden="true" className="size-14 animate-spin rounded-full border-4 border-white/25 border-t-accent" />
              </div>
            )}

            {opened && !failed && !ended && (
              <div
                className={`absolute inset-0 transition-opacity duration-300 has-focus-visible:opacity-100 ${hidden ? "pointer-events-none opacity-0" : "pointer-events-none opacity-100 [&_button]:pointer-events-auto [&_input]:pointer-events-auto"}`}
              >
                <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-black/85 to-transparent" />
                <div className="absolute inset-x-0 top-0 h-1/3 bg-linear-to-b from-black/80 to-transparent" />
                <div
                  className={`absolute inset-0 items-center justify-center gap-6 pb-8 sm:gap-12 ${started ? "hidden pointer-coarse:flex" : "flex"} ${busy ? "invisible" : ""} ${reading ? "[@container_player_(max-height:40rem)]:hidden!" : ""}`}
                >
                  {started && <ControlButton icon="rewind" label={t.film.back} onClick={() => skip(-SKIP_SECONDS)} className="bg-ink/50" />}
                  <button
                    type="button"
                    aria-label={playing ? t.film.pause : t.film.play}
                    onClick={togglePlay}
                    className="inline-flex size-16 items-center justify-center rounded-2xl border border-white/25 bg-ink/60 text-white shadow-2xl backdrop-blur-sm transition-[background-color,scale] hover:scale-105 hover:bg-ink/80 sm:size-24"
                  >
                    <Icon name={playing ? "pause" : "play"} className="size-8 sm:size-10" />
                  </button>
                  {started && <ControlButton icon="forward" label={t.film.ahead} onClick={() => skip(SKIP_SECONDS)} className="bg-ink/50" />}
                </div>
                <div className="absolute inset-x-0 top-0 flex items-start gap-2 px-3 pt-2 sm:px-8 sm:pt-6">
                  <div className="mr-auto min-w-0 pt-1 max-sm:pt-0.5">
                    <p className="truncate font-bold sm:text-2xl">{title.title}</p>
                    {line && <p className="truncate text-sm font-semibold text-snow/75 sm:text-base">{line}</p>}
                  </div>
                  <button
                    type="button"
                    className={topControl}
                    aria-label={`${t.film.quality}${height ? ` ${height}p` : ""}`}
                    title={t.film.settings}
                    aria-expanded={menu === "settings"}
                    onClick={() => setMenu(menu === "settings" ? null : "settings")}
                  >
                    <Icon name="quality" className="size-6" />
                    <span className="max-sm:hidden">{t.film.quality}</span>{" "}
                    {height > 0 && <span className="font-semibold text-snow/75 max-sm:hidden">{height}p</span>}
                  </button>
                  <button
                    type="button"
                    className={topControl}
                    aria-label={t.film.subtitles}
                    title={t.film.subtitles}
                    aria-expanded={menu === "subtitles"}
                    onClick={() => setMenu(menu === "subtitles" ? null : "subtitles")}
                  >
                    <Icon name="subtitles" className={`size-6 ${subtitleLang ? "text-snow" : "text-snow/75"}`} />
                    <span className="max-sm:hidden">{t.film.subtitles}</span>
                  </button>
                </div>
                <div className="absolute inset-x-0 bottom-0 px-3 pb-2 sm:px-8 sm:pb-5">
                  <p className="mb-1 whitespace-nowrap text-right font-semibold tabular-nums max-sm:hidden">
                    {formatClock(time)} <span className="text-snow/75">/ {formatClock(duration)}</span>
                  </p>
                  <input
                    type="range"
                    data-seek
                    className="player-range block"
                    min={0}
                    max={Math.max(1, Math.floor(duration))}
                    step={1}
                    value={Math.floor(time)}
                    aria-label={t.film.seek}
                    aria-valuetext={fmt(t.film.position, { time: formatClock(time), total: formatClock(duration) })}
                    style={{ "--fill": percent(time), "--loaded": percent(loaded) } as CSSProperties}
                    onChange={(event) => seek(Number(event.target.value))}
                  />
                  <div className="flex items-center gap-0.5 sm:gap-1">
                    <ControlButton icon={playing ? "pause" : "play"} label={playing ? t.film.pause : t.film.play} onClick={togglePlay} className={rowControl} />
                    <ControlButton icon="rewind" label={t.film.back} onClick={() => skip(-SKIP_SECONDS)} className={rowControl} />
                    <ControlButton icon="forward" label={t.film.ahead} onClick={() => skip(SKIP_SECONDS)} className={rowControl} />
                    {next && <ControlButton icon="nextItem" label={fmt(t.film.nextOf, { name: next.label })} onClick={() => go(next)} />}
                    <ControlButton icon={muted || volume === 0 ? "muted" : "volume"} label={muted ? t.film.unmute : t.film.mute} onClick={toggleMute} />
                    <input
                      type="range"
                      className="player-range w-20! max-md:hidden pointer-coarse:hidden"
                      min={0}
                      max={100}
                      step={5}
                      value={muted ? 0 : Math.round(volume * 100)}
                      aria-label={t.film.volume}
                      style={{ "--fill": `${muted ? 0 : volume * 100}%`, "--range-color": "var(--color-snow)" } as CSSProperties}
                      onChange={(event) => setVolume(Number(event.target.value) / 100)}
                    />
                    <div className="ml-auto flex items-center">
                      <span className="whitespace-nowrap pr-1 text-sm font-semibold tabular-nums sm:hidden">
                        {formatClock(time)}
                        <span className="text-snow/75 max-[24rem]:hidden"> / {formatClock(duration)}</span>
                      </span>
                      <ControlButton icon={full ? "shrink" : "expand"} label={full ? t.film.exitFullscreen : t.theater.fullscreen} onClick={toggleFullscreen} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {embed && outside !== null && !failed && (
              <div className="absolute right-3 top-3 z-15 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMenu(menu === "settings" ? null : "settings")}
                  className="rounded-md bg-ink/85 px-3 py-1.5 text-xs font-semibold text-snow backdrop-blur-sm transition hover:bg-ink"
                >
                  {t.film.settings}
                </button>
                <button
                  type="button"
                  onClick={() => setMenu(menu === "subtitles" ? null : "subtitles")}
                  className="rounded-md bg-ink/85 px-3 py-1.5 text-xs font-semibold text-snow backdrop-blur-sm transition hover:bg-ink"
                >
                  {t.film.subtitles}
                </button>
              </div>
            )}

            {subtitles.lines.length > 0 && !ended && (
              <div
                lang={subtitleLang ?? undefined}
                dir={subtitleLang === "ar" ? "rtl" : "ltr"}
                data-subtitles
                style={{ "--subtitle-scale": { small: 0.8, medium: 1, large: 1.3 }[settings.subtitleSize] } as CSSProperties}
                className={`subtitle pointer-events-none absolute inset-x-[6%] text-center text-snow transition-[bottom] duration-200 ${settings.subtitlePosition === "top" ? (hidden ? "top-[5%]" : "top-14 sm:top-24") : hidden ? "bottom-[5%]" : "bottom-19 sm:bottom-31"}`}
              >
                {subtitles.lines.map((line, i) => (
                  <p key={i}>
                    <span>{line}</span>
                  </p>
                ))}
              </div>
            )}

            {menu && (opened || outside !== null) && !failed && (
              <PlayerMenu
                kind={menu}
                playable={playable}
                series={episode !== null}
                available={available}
                subtitleLang={subtitleLang}
                subtitleFailed={subtitles.failed}
                onRetrySubtitles={subtitles.retry}
                height={height}
                onQuality={setQuality}
                onSpeed={(speed) => {
                  savePlayerSettings({ speed });
                  if (video.current) video.current.playbackRate = speed;
                }}
                servers={servers}
                activeServerUrl={activeServerUrl}
                onSelectServer={handleSelectServer}
                apiTracks={apiTracks}
                apiLoading={apiLoading}
                selectedApiTrackId={selectedApiTrack?.id ?? null}
                onSelectApiTrack={(track) => void handleSelectApiTrack(track)}
                subtitleConfig={subtitleConfig}
                onApplySubtitleConfig={handleApplySubtitleConfig}
                onUploadSubtitles={(cues) => {
                  setSelectedApiTrack(null);
                  setApiCues(null);
                  setSubtitleConfig(null);
                  setUploadedCues(cues);
                }}
                titleName={title.title}
                onClose={() => setMenu(null)}
              />
            )}

            {ended && (
              <div className="page-enter absolute inset-0 flex flex-col items-center justify-center gap-4 bg-ink/85 p-4 text-center">
                {next && <p className="text-mute">{t.film.upNext}</p>}
                <p className="type-title text-xl sm:text-3xl">{next ? next.label : t.film.finished}</p>
                <div className="flex flex-wrap justify-center gap-3">
                  {next && (
                    <button type="button" autoFocus className={button("primary")} onClick={() => go(next)}>
                      <Icon name="play" />
                      {countdown === null ? t.film.nextEpisode : fmt(t.film.nextIn, { n: countdown })}
                    </button>
                  )}
                  {countdown !== null && (
                    <button type="button" className={button("ghost")} onClick={() => setCountdown(null)}>
                      {t.film.stay}
                    </button>
                  )}
                  <button
                    type="button"
                    className={button("ghost")}
                    onClick={() => {
                      seek(0);
                      togglePlay();
                    }}
                  >
                    <Icon name="history" />
                    {t.film.replay}
                  </button>
                </div>
              </div>
            )}

            <StageCover label={opened || failed || outside !== null ? undefined : t.film.loading} />
            {failed && outside === null && (
              <div role="alert" className="page-enter absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-ink p-4 text-center">
                <h2 className="type-title text-xl sm:text-3xl">{t.film.errorTitle}</h2>
                <p className="max-w-lg text-sm text-mute sm:text-base">{t.film.errorText}</p>
                <button type="button" className={button("primary", "mt-2")} onClick={retry}>
                  {t.common.retry}
                </button>
                {embed && (
                  <button type="button" className={button("ghost")} onClick={() => setOutside(waiting.current.at)}>
                    {fmt(t.film.embedOpen, { provider: EMBED_ADAPTERS[embed.provider].name })}
                  </button>
                )}
              </div>
            )}
            {embed && outside !== null && (
              <EmbedFrame
                title={title}
                episode={episode}
                name={name}
                embed={embed}
                fallbackIds={imdbId ? [imdbId] : undefined}
                at={outside}
                subtitles={embedLang}
                subtitle={subtitleConfig}
                autoplay={1}
                primaryColor="#e50914"
                selectedUrl={activeServerUrl}
                onCandidatesChange={handleCandidatesChange}
                onSelectCandidate={(candidate) => setActiveServerUrl(candidate.url)}
              />
            )}
          </div>
        </Scene>

        {(episode || resumedAt > 0) && (
          <div className="mx-auto mt-4 flex max-w-[calc(88svh*16/9)] flex-wrap items-center gap-3 bg-raise p-3 max-sm:px-4 sm:rounded-panel">
            {episode && <WatchSwitches autoplay />}
            {resumedAt > 0 && !ended && (
              <p className="flex items-center gap-3 px-1 text-mute">
                {fmt(t.resume.resumed, { time: formatClock(resumedAt) })}
                <button
                  type="button"
                  className={button("outline")}
                  onClick={() => {
                    setResumedAt(0);
                    seek(0);
                  }}
                >
                  {t.resume.restart}
                </button>
              </p>
            )}
            {(previous || next) && (
              <div className="ml-auto flex min-w-0 max-w-full flex-wrap gap-3 max-sm:w-full">
                {previous && (
                  <button
                    type="button"
                    className={button("ghost", "max-sm:w-full")}
                    aria-label={fmt(t.film.previousOf, { name: previous.label })}
                    onClick={() => go(previous)}
                  >
                    <Icon name="previousItem" />
                    {t.common.previous}
                  </button>
                )}
                {next && (
                  <button type="button" className={button("primary", "max-w-full max-sm:w-full")} onClick={() => go(next)}>
                    <span className="min-w-0 truncate">
                      {t.film.nextEpisode}: {next.label}
                    </span>
                    <Icon name="nextItem" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        {embed && outside !== null && ownSubtitles && (
          <>
            <div role="group" aria-label={t.film.subtitles} className="mx-auto mt-3 flex w-[min(100%-clamp(2rem,8vw,8rem),80svh*16/9)] flex-wrap items-center gap-2">
              <span className="mr-1 text-mute">{t.film.subtitles}</span>
              <button
                type="button"
                className={chip}
                aria-pressed={embedLang === null && !selectedApiTrack && !subtitleConfig?.subUrl}
                onClick={() => {
                  void handleSelectApiTrack(null);
                  handleApplySubtitleConfig(null);
                  savePlayerSettings({ subtitles: "off" });
                }}
              >
                {t.film.off}
              </button>
              {SUBTITLE_LANGS.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={chip}
                  aria-pressed={embedLang === code && !selectedApiTrack && !subtitleConfig?.subUrl}
                  onClick={() => {
                    void handleSelectApiTrack(null);
                    handleApplySubtitleConfig({ dsLang: code });
                    savePlayerSettings({ subtitles: code });
                  }}
                >
                  {t.film.languages[code]}
                </button>
              ))}
              {apiTracks.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  className={chip}
                  aria-pressed={selectedApiTrack?.id === track.id}
                  onClick={() => void handleSelectApiTrack(track)}
                >
                  {track.label}
                </button>
              ))}
            </div>
          </>
        )}
        {ownSubtitles && !available.length && !apiTracks.length && !subtitleConfig?.subUrl && (
          <p className="mx-auto mt-3 w-[min(100%-clamp(2rem,8vw,8rem),80svh*16/9)] text-mute">{t.film.noSubtitles}</p>
        )}
      </div>

      <div className={watchAside}>{aside}</div>

      <div className={watchDetails}>
        {children}

        <details className="group mt-8 hidden pointer-fine:block">
          <summary className="inline-flex min-h-11 list-none items-center gap-2 font-semibold text-mute hover:text-snow">
            <Icon name="right" className="size-4 transition-transform group-open:rotate-90" />
            {t.theater.shortcuts}
          </summary>
          <dl className="mt-2 grid max-w-2xl grid-cols-[auto_1fr] items-center gap-x-5 gap-y-2">
            {[
              ["K", t.theater.keys.play],
              ["← →", t.theater.keys.seek],
              ["C", t.film.keySubtitles],
              ["M", t.theater.keys.mute],
              ["F", t.theater.keys.full],
              ...(episode
                ? [
                  ["N", t.film.nextEpisode],
                  ["P", t.film.previousEpisode],
                ]
                : []),
            ].map(([key, label]) => (
              <div key={key} className="contents">
                <dt>
                  <kbd className="inline-block min-w-10 rounded-md bg-raise px-2.5 py-1 text-center font-sans font-bold">{key}</kbd>
                </dt>
                <dd className="text-mute">{label}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </div>
  );
}