import { intlTag, isLocale } from "@/shared/i18n/config";
/** The shape and pace of the signal line in the header. All of it follows from real measurements. */
export const LINE = { width: 44, height: 20, step: 4, end: 40, low: 16, high: 3 };
/** One more than fits, so that the line can glide in from the right without a gap on the left. */
export const KEEP = 11;

const QUICKEST = 30;
const SLOWEST = 800;

/** Up is slow. Each doubling of the time is the same height, so small and large times both show. */
export function lineY(ms: number): number {
  const part = Math.log(Math.min(SLOWEST, Math.max(QUICKEST, ms)) / QUICKEST) / Math.log(SLOWEST / QUICKEST);
  return Math.round((LINE.low - part * (LINE.low - LINE.high)) * 100) / 100;
}

/** The newest measurement is at the right end. Where there are none yet, there is no line. */
export const linePoints = (history: number[]): [x: number, y: number][] =>
  history.slice(-KEEP).map((ms, i, all) => [LINE.end - (all.length - 1 - i) * LINE.step, lineY(ms)]);

/** Seconds the point takes along the line: 1.4 on a quick connection, up to 4 on a slow one. */
export const lineSeconds = (ms: number): number => Math.min(4, 1.2 + ms / 200);

/** The part of a run that the point is on its way. In the rest its tail catches up, and it waits. */
const MOVING = 0.8;

/** The way of the point as steps of an animation, fading in at the start and out at the end. */
export const runFrames = (points: [x: number, y: number][]): Keyframe[] => {
  const last = points.length - 1;
  const at = ([x, y]: [number, number]) => `translate(${x}px, ${y}px)`;
  return [
    ...points.map((point, i) => ({ transform: at(point), opacity: i === 0 || i === last ? 0 : 1, offset: (i / last) * MOVING })),
    { transform: at(points[last]), opacity: 0, offset: 1 },
  ];
};

/** What is shown and read out: "66 ms", or seconds from one second on, so three places always hold the figure. */
export function pingTime(ms: number, lang: string): { figure: string; unit: string } {
  if (ms < 1000) return { figure: String(ms), unit: "ms" };
  return { figure: (ms / 1000).toLocaleString(isLocale(lang) ? intlTag[lang] : lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }), unit: "s" };
}
