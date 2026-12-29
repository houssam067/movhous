"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { SubtitleLang } from "@/shared/config/films";
import { parseSubtitles, type Cue } from "@/frontend/lib/subtitles";

/** Files already read, so switching back and forth does not download them again. */
const files = new Map<string, Promise<Cue[]>>();

function readCues(file: string): Promise<Cue[]> {
  const known = files.get(file);
  if (known) return known;
  const request = fetch(`/subtitles/${file}`).then(async (response) => {
    if (!response.ok) throw new Error(`Subtitles answered ${response.status}`);
    const cues = parseSubtitles(await response.text());
    if (!cues.length) throw new Error("No subtitles in the file");
    return cues;
  });
  files.set(file, request);
  request.catch(() => files.delete(file));
  return request;
}

export async function readExternalCues(url: string): Promise<Cue[]> {
  const known = files.get(url);
  if (known) return known;
  const request = fetch(url).then(async (response) => {
    if (!response.ok) throw new Error(`API subtitles answered ${response.status}`);
    const cues = parseSubtitles(await response.text());
    if (!cues.length) throw new Error("No subtitles in API response");
    return cues;
  });
  files.set(url, request);
  request.catch(() => files.delete(url));
  return request;
}

/**
 * Lets the browser keep the subtitles in step with the picture, whatever the speed or the jump, and gives back the
 * lines to draw. A positive `delay` shows them later. Supports static files, uploaded cues, and API subtitle URLs.
 */
export function useSubtitles(
  video: RefObject<HTMLVideoElement | null>,
  lang: SubtitleLang | null,
  file: string | null,
  delay: number,
  customCues?: Cue[] | null,
  externalUrl?: string | null,
) {
  const tracks = useRef(new Map<string, { track: TextTrack; cues: VTTCue[] }>());
  const [shown, setShown] = useState<{ key: string; lines: string[] } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const el = video.current;
    if (!el || !lang) return;

    const hasCustom = Boolean(customCues && customCues.length > 0);
    const sourceKey = hasCustom ? "__uploaded__" : externalUrl ? `url:${externalUrl}` : file;
    if (!sourceKey) return;

    let left = false;
    let track: TextTrack | undefined;

    const draw = (active: VTTCue[]) =>
      setShown({ key: sourceKey, lines: active.flatMap((cue) => cue.text.split("\n")) });
    const show = () => draw([...(track?.activeCues ?? [])] as VTTCue[]);
    const enter = () => track && (track.mode = "showing");
    const exit = () => track && (track.mode = "hidden");

    const loader: Promise<Cue[]> = hasCustom
      ? Promise.resolve(customCues!)
      : externalUrl
        ? readExternalCues(externalUrl)
        : readCues(file!);

    loader.then(
      (cues) => {
        if (left) return;
        let known = tracks.current.get(sourceKey);
        if (!known) {
          const label = hasCustom ? "Uploaded" : externalUrl ? "API" : lang === "ar" ? "العربية" : "English";
          known = {
            track: el.addTextTrack("subtitles", label, lang),
            cues: cues.map((cue) => new VTTCue(cue.start, cue.end, cue.text)),
          };
          tracks.current.set(sourceKey, known);
          for (const cue of known.cues) known.track.addCue(cue);
        }
        track = known.track;
        track.mode = "hidden";
        known.cues.forEach((cue, i) => {
          const start = Math.max(0, cues[i].start + delay);
          const end = Math.max(0, cues[i].end + delay);
          if (end >= cue.startTime) [cue.endTime, cue.startTime] = [end, start];
          else[cue.startTime, cue.endTime] = [start, end];
        });
        track.addEventListener("cuechange", show);
        el.addEventListener("webkitbeginfullscreen", enter);
        el.addEventListener("webkitendfullscreen", exit);
        setFailed(null);
        draw(known.cues.filter((cue) => cue.startTime <= el.currentTime && el.currentTime < cue.endTime));
      },
      () => !left && setFailed(sourceKey),
    );

    return () => {
      left = true;
      el.removeEventListener("webkitbeginfullscreen", enter);
      el.removeEventListener("webkitendfullscreen", exit);
      if (!track) return;
      track.removeEventListener("cuechange", show);
      track.mode = "disabled";
    };
  }, [video, lang, file, delay, attempt, customCues, externalUrl]);

  const activeKey = customCues?.length ? "__uploaded__" : externalUrl ? `url:${externalUrl}` : file;

  return {
    lines: shown && activeKey && shown.key === activeKey ? shown.lines : [],
    failed: activeKey !== null && failed === activeKey,
    retry: useCallback(() => setAttempt((a) => a + 1), []),
  };
}