export interface Cue {
  start: number;
  end: number;
  text: string;
}

/** 00:01:02,500 (SRT) or 01:02.500 (WebVTT). */
const TIME = /(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/;
const LINE = new RegExp(`${TIME.source}\\s*-->\\s*${TIME.source}`);

const seconds = (h: string | undefined, m: string, s: string, ms: string) => Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, "0")) / 1000;

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&lrm;": "\u200e", "&rlm;": "\u200f" };

/** Formatting tags are dropped: the visitor decides how subtitles look. React shows the rest as text, never as HTML. */
const clean = (text: string) =>
  text
    .replace(/\{\\[^}]*\}/g, "")
    .replace(/<\/?[a-z][^>]*>|<\d[\d:.]*>/gi, "")
    .replace(/&(?:amp|lt|gt|nbsp|lrm|rlm);/g, (entity) => ENTITIES[entity])
    .split("\n").map((line) => line.trim()).filter(Boolean).join("\n");

/** Reads SRT and WebVTT. Damaged blocks are skipped, so one bad line never costs the whole film its subtitles. */
export function parseSubtitles(file: string): Cue[] {
  const lines = file.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const cues: Cue[] = [];
  for (let i = 0; i < lines.length; i++) {
    const match = LINE.exec(lines[i]);
    if (!match) continue;
    const start = seconds(match[1], match[2], match[3], match[4]);
    const end = seconds(match[5], match[6], match[7], match[8]);
    const text: string[] = [];
    while (i + 1 < lines.length && lines[i + 1].trim() && !LINE.test(lines[i + 1])) text.push(lines[++i]);
    const cleaned = clean(text.join("\n"));
    if (cleaned && end > start) cues.push({ start, end, text: cleaned });
  }
  return cues.sort((a, b) => a.start - b.start);
}
