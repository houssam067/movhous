import { SUBTITLE_LANGS, type SubtitleLang } from "@/shared/config/films";

export const PLAYER_KEY = "rideau:player:v1";
export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export const SUBTITLE_SIZES = ["small", "medium", "large"] as const;
export const SUBTITLE_POSITIONS = ["bottom", "top"] as const;
export type SubtitlePosition = (typeof SUBTITLE_POSITIONS)[number];
export type SubtitleSize = (typeof SUBTITLE_SIZES)[number];

/** What the player remembers from one film to the next. */
export interface PlayerSettings {
  volume: number;
  muted: boolean;
  speed: number;
  /** Null until someone chooses. */
  subtitles: SubtitleLang | "off" | null;
  subtitleSize: SubtitleSize;
  subtitlePosition: SubtitlePosition;
  /** Lines of picture, or null to follow the size of the player. */
  quality: number | null;
  /** Go on to the next episode without being asked. */
  autoplayNext: boolean;
  /** Blur the episodes after the one that is open. */
  spoilerMode: boolean;
  /** Seconds by which someone moved the subtitles of a film, by file. A wrong timing belongs to one file, not to all. */
  subtitleDelays: Record<string, number>;
}

export const DELAY_STEP = 0.5;
const MAX_DELAY = 60;
const MAX_DELAYS = 50;

/** The delays with one of them changed. Zero is not kept, and the oldest make way. */
export function withDelay(delays: PlayerSettings["subtitleDelays"], file: string, delay: number): PlayerSettings["subtitleDelays"] {
  const others = Object.entries(delays).filter(([name]) => name !== file);
  const seconds = Math.min(MAX_DELAY, Math.max(-MAX_DELAY, Math.round(delay * 10) / 10));
  return Object.fromEntries((seconds ? [...others, [file, seconds] as const] : others).slice(-MAX_DELAYS));
}

const readDelays = (value: unknown): PlayerSettings["subtitleDelays"] =>
  Object.fromEntries(Object.entries(value && typeof value === "object" ? value : {}).filter(([, s]) => typeof s === "number" && Math.abs(s) <= MAX_DELAY && s !== 0).slice(-MAX_DELAYS));

export const DEFAULT_SETTINGS: PlayerSettings = Object.freeze({ volume: 1, muted: false, speed: 1, subtitles: null, subtitleSize: "medium", subtitlePosition: "bottom", quality: null, autoplayNext: true, spoilerMode: true, subtitleDelays: {} });

export function parseSettings(raw: string | null): PlayerSettings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const v = JSON.parse(raw) as Partial<PlayerSettings> | null;
    const known = <T,>(list: readonly T[], value: unknown, fallback: T) => (list.includes(value as T) ? (value as T) : fallback);
    return {
      volume: typeof v?.volume === "number" && v.volume >= 0 && v.volume <= 1 ? v.volume : 1,
      muted: v?.muted === true,
      speed: known<number>(SPEEDS, v?.speed, 1),
      subtitles: known<PlayerSettings["subtitles"]>([...SUBTITLE_LANGS, "off"], v?.subtitles, null),
      subtitleSize: known(SUBTITLE_SIZES, v?.subtitleSize, "medium"),
      subtitlePosition: known(SUBTITLE_POSITIONS, v?.subtitlePosition, "bottom"),
      quality: typeof v?.quality === "number" && v.quality > 0 ? v.quality : null,
      autoplayNext: v?.autoplayNext !== false,
      spoilerMode: v?.spoilerMode !== false,
      subtitleDelays: readDelays(v?.subtitleDelays),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** The language to show: the one chosen before, or Arabic for someone whose browser is in Arabic. Never one without a file. */
export function subtitleChoice(chosen: PlayerSettings["subtitles"], available: readonly SubtitleLang[], browser: readonly string[]): SubtitleLang | null {
  const wanted = chosen ?? (browser[0]?.toLowerCase().startsWith("ar") ? "ar" : "off");
  return wanted !== "off" && available.includes(wanted) ? wanted : null;
}
