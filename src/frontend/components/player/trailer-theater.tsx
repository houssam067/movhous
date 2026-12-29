"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Scene } from "@/frontend/components/motion/scene";
import { stageFrame, StageCover } from "@/frontend/components/player/stage-cover";
import { watchAside, watchDetails, watchGrid, watchStage } from "@/frontend/components/player/watch-grid";
import { VideoStill } from "@/frontend/components/title/video-still";
import { button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Rail } from "@/frontend/components/ui/rail";
import { saveProgress, savedTime } from "@/frontend/hooks/use-progress";
import { fmt, formatClock } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";
import { BUFFERING, ENDED, loadYouTubeApi, PLAYING, youtubeWatchUrl, type YouTubePlayer } from "@/frontend/lib/youtube";
import type { TitleVideo } from "@/shared/types/title";
import { prefersReducedMotion } from "@/frontend/lib/motion";

type Status = "loading" | "ready" | "blocked" | "offline";

const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]") !== null;

/** How often the position is saved while a trailer plays. */
const SAVE_EVERY_MS = 2000;
const CHANGE_MS = 520;

/** A video, and what it belongs to when that is a season or an episode. */
export type TheaterVideo = TitleVideo & { label?: string; /** Not one of the title's own videos, so "Continue watching trailers" could not open it. */ apart?: boolean };

interface Props {
  title: CardTitle;
  videos: TheaterVideo[];
  /** One picture per video. */
  art: (string | null)[];
  initialKey: string;
  /** The title presentation, between the player and the other videos. */
  children: ReactNode;
  /** The episode this is about, such as "2-5". Another one keeps the player and brings its own video. */
  place?: string;
  /** The place was reached because the video before ended, so its own video plays on. */
  goesOn?: boolean;
  onEnded?: () => void;
  /** The switches of a series, under the screen. */
  bar?: ReactNode;
  /** The list of episodes. With it the stage shares the screen, as on the watch page. */
  aside?: ReactNode;
}

export function TrailerTheater({ title, videos, art, initialKey, children, place, goesOn = false, onEnded, bar, aside }: Props) {
  const { lang, t } = useI18n();
  const stage = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YouTubePlayer | null>(null);
  const [currentKey, setCurrentKey] = useState(initialKey);
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);
  const [playing, setPlaying] = useState(false);
  /** The curtain closes for a moment while one video makes way for another. */
  const [changing, setChanging] = useState(false);
  /** The second playback was picked up from, when it was not the beginning. */
  const [resumedAt, setResumedAt] = useState(0);
  /** The video the player starts with. Later ones are given to the same player. */
  const [startKey] = useState(initialKey);
  const [shownPlace, setShownPlace] = useState(place);
  if (place !== shownPlace) {
    setShownPlace(place);
    if (initialKey !== currentKey) {
      setCurrentKey(initialKey);
      setChanging(true);
      setPlaying(false);
    }
  }
  const wanted = useRef(startKey);
  /** The videos that were seen to their end. Episodes often share a trailer, and it is not played over and over. */
  const finished = useRef(new Set<string>());
  const whenEnded = useRef(onEnded);
  useEffect(() => {
    whenEnded.current = onEnded;
  }, [onEnded]);

  const index = Math.max(0, videos.findIndex((v) => v.key === currentKey));
  const current = videos[index];

  useEffect(() => {
    let cancelled = false;
    let instance: YouTubePlayer | null = null;
    const host = mount.current;
    loadYouTubeApi().then(
      (api) => {
        if (cancelled || !host) return;
        // YouTube replaces this element with its iframe, so React must not own it.
        const target = document.createElement("div");
        host.replaceChildren(target);
        const key = wanted.current;
        const start = savedTime(key);
        setResumedAt(start);
        instance = new api.Player(target, {
          host: "https://www.youtube-nocookie.com",
          videoId: key,
          width: "100%",
          height: "100%",
          // autoplay stays off: a trailer only starts when the visitor presses play.
          playerVars: { autoplay: 0, rel: 0, playsinline: 1, start, hl: lang, cc_lang_pref: lang, origin: window.location.origin },
          events: {
            onReady: () => {
              if (cancelled) return;
              player.current = instance;
              setStatus("ready");
              // Another one may have been chosen while the player was loading.
              if (wanted.current !== key) instance?.cueVideoById(wanted.current, savedTime(wanted.current));
            },
            onError: () => {
              if (cancelled) return;
              setPlaying(false);
              setStatus("blocked");
            },
            // Buffering is a pause in the picture, not in the show.
            onStateChange: ({ data }) => {
              if (cancelled || data === BUFFERING) return;
              setPlaying(data === PLAYING);
              if (data !== ENDED) return;
              finished.current.add(wanted.current);
              whenEnded.current?.();
            },
          },
        });
      },
      () => !cancelled && setStatus("offline"),
    );
    return () => {
      cancelled = true;
      player.current = null;
      instance?.destroy();
      host?.replaceChildren();
    };
  }, [lang, attempt]);

  /** Gives the player the video that is shown now. It waits for a press on play. */
  const cue = useCallback((key: string) => {
    wanted.current = key;
    if (!player.current) return;
    setStatus("ready");
    const start = savedTime(key);
    setResumedAt(start);
    player.current.cueVideoById(key, start);
  }, []);

  // Another episode was chosen in the list.
  const cuedPlace = useRef(place);
  useEffect(() => {
    if (cuedPlace.current === place) return;
    cuedPlace.current = place;
    if (wanted.current === initialKey) return;
    cue(initialKey);
    // Only after a video that the visitor started, and with the sound as they left it.
    if (goesOn && !finished.current.has(initialKey)) player.current?.playVideo();
  }, [place, initialKey, goesOn, cue]);

  // Gives the video frame a name that screen readers can announce.
  useEffect(() => {
    if (status === "ready" && current) player.current?.getIframe().setAttribute("title", fmt(t.theater.player, { name: current.name }));
  }, [status, current, t]);

  const select = useCallback((key: string) => {
    setCurrentKey(key);
    setChanging(true);
    setPlaying(false);
    cue(key);
    // The address follows the video, so sharing it opens the same one.
    const url = new URL(window.location.href);
    url.searchParams.set("v", key);
    window.history.replaceState(null, "", url);
    // The list of videos sits below the player, so the choice brings the player back into view.
    stage.current?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "instant" : "smooth" });
  }, [cue]);

  useEffect(() => {
    if (!changing) return;
    const timer = setTimeout(() => setChanging(false), CHANGE_MS);
    return () => clearTimeout(timer);
  }, [changing, currentKey]);

  // Remembers the position for "Continue Watching Trailers".
  useEffect(() => {
    if (status !== "ready" || !current || current.apart) return;
    let last = -1;
    const save = () => {
      const p = player.current;
      const time = p?.getCurrentTime() ?? 0;
      if (!p || !time || Math.abs(time - last) < 1) return;
      last = time;
      saveProgress({ title, video: current.key, videoName: current.name, time, duration: p.getDuration() });
    };
    const timer = setInterval(save, SAVE_EVERY_MS);
    window.addEventListener("pagehide", save);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [status, current, title]);

  const restart = () => {
    setResumedAt(0);
    player.current?.seekTo(0, true);
  };

  const step = useCallback((by: number) => select(videos[(index + by + videos.length) % videos.length].key), [index, select, videos]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage.current?.requestFullscreen?.().catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
      const p = player.current;
      const togglePlay = () => (p?.getPlayerState() === PLAYING ? p.pauseVideo() : p?.playVideo());
      const seek = (by: number) => p?.seekTo(Math.max(0, p.getCurrentTime() + by), true);
      const actions: Record<string, () => void> = {
        k: togglePlay,
        m: () => (p?.isMuted() ? p.unMute() : p?.mute()),
        f: toggleFullscreen,
        n: () => videos.length > 1 && step(1),
        p: () => videos.length > 1 && step(-1),
        arrowleft: () => seek(-10),
        arrowright: () => seek(10),
      };
      // Space keeps its normal job on buttons and links.
      if (event.target === document.body) actions[" "] = togglePlay;
      const action = actions[event.key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, toggleFullscreen, videos.length]);

  const failed = status === "blocked" || status === "offline";
  const retry = () => {
    setStatus("loading");
    setAttempt((a) => a + 1);
  };

  const screen = (
    <>
      <Scene type={title.type} id={title.id}>
      <div
        ref={stage}
        data-status={status}
        data-playing={playing || undefined}
        className={`stage ${stageFrame} ${aside ? watchStage : ""} ${status === "loading" || changing ? "" : "stage-open"}`}
      >
        <div ref={mount} className={`absolute inset-0 [&_iframe]:size-full ${failed ? "invisible" : ""}`} />
        <StageCover label={status === "loading" ? t.theater.loading : undefined} />
        {failed && (
          <div role="alert" className="page-enter absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-ink p-4 text-center">
            <h2 className="type-title text-xl sm:text-3xl">{t.theater.errorTitle}</h2>
            <p className="max-w-lg text-sm text-mute sm:text-base">{status === "blocked" ? t.theater.errorText : t.theater.errorOffline}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              {status === "offline" ? (
                <button type="button" className={button("primary")} onClick={retry}>{t.common.retry}</button>
              ) : (
                videos.length > 1 && <button type="button" className={button("primary")} onClick={() => step(1)}>{t.theater.tryNext}</button>
              )}
              <a href={youtubeWatchUrl(current.key)} target="_blank" rel="noopener" className={button("ghost")}>{t.theater.onYoutube}<Icon name="external" /></a>
            </div>
          </div>
        )}
      </div>
      </Scene>

      <div className={`stage-notes mx-auto mt-4 flex ${aside ? "w-full max-sm:px-4 min-[1100px]:max-w-[calc(88svh*16/9)]" : "w-[min(100%-clamp(2rem,8vw,8rem),80svh*16/9)]"} flex-wrap items-center gap-x-6 gap-y-3`}>
        <p aria-live="polite" className="me-auto min-w-0">
          <span className="me-2 text-mute">{current.label ?? t.theater.nowShowing}</span>
          <span dir="auto" key={current.key} className="focus-in inline-block font-bold" lang={current.language || undefined}>{current.name}</span>
        </p>
        {resumedAt > 0 && status === "ready" && (
          <p className="flex items-center gap-3 text-mute">
            {fmt(t.resume.resumed, { time: formatClock(resumedAt) })}
            <button type="button" className={button("outline")} onClick={restart}>{t.resume.restart}</button>
          </p>
        )}
        <button type="button" className={button("ghost")} onClick={toggleFullscreen}><Icon name="expand" />{t.theater.fullscreen}</button>
      </div>
      {bar}
    </>
  );
  const rest = (
    <>
      {children}

      {videos.length > 1 && (
        <div className="mt-12">
          <Rail title={t.theater.choose}>
            {videos.map((video, i) => (
              <li key={video.key} className="w-[68vw] max-w-72 shrink-0 snap-start lg:w-76 lg:max-w-none">
                <button type="button" aria-pressed={video.key === current.key} onClick={() => select(video.key)} className="group block w-full text-start">
                  <VideoStill path={art[i]} sizes="19rem" />
                  <span dir="auto" className="mt-2.5 line-clamp-2 font-semibold leading-snug" lang={video.language || undefined}>{video.name}</span>
                  <span className="mt-0.5 block text-sm text-mute">
                    {video.label ?? t.theater.kinds[video.kind]}{video.official && `${t.common.comma}${t.theater.official.toLowerCase()}`}
                  </span>
                </button>
              </li>
            ))}
          </Rail>
        </div>
      )}

      <details className={`group mt-6 ${aside ? "" : "page-x page-width"} hidden pointer-fine:block`}>
        <summary className="inline-flex min-h-11 list-none items-center gap-2 font-semibold text-mute hover:text-snow">
          <Icon name="right" className="size-4 transition-transform group-open:rotate-90" />
          {t.theater.shortcuts}
        </summary>
        <dl className="mt-2 grid max-w-2xl grid-cols-[auto_1fr] items-center gap-x-5 gap-y-2">
          {[["K", t.theater.keys.play], ["M", t.theater.keys.mute], ["F", t.theater.keys.full], ["← →", t.theater.keys.seek], ["N", t.theater.keys.next], ["P", t.theater.keys.prev]].map(([key, label]) => (
            <div key={key} className="contents">
              <dt><kbd className="inline-block min-w-10 rounded-md bg-raise px-2.5 py-1 text-center font-sans font-bold">{key}</kbd></dt>
              <dd className="text-mute">{label}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
  if (!aside) return <div>{screen}{rest}</div>;
  return (
    <div className={watchGrid}>
      <div className="min-w-0">{screen}</div>
      <div className={watchAside}>{aside}</div>
      <div className={`${watchDetails} [&_.rail_:is(.page-x)]:px-0`}>{rest}</div>
    </div>
  );
}
