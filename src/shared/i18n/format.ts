import type { LatestEpisode } from "@/shared/types/title";
import type { Dictionary } from ".";
import { intlTag, type Locale } from "./config";
import type { Forms } from "./en";

/** Replaces {name} placeholders. */
export function fmt(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

export function plural(lang: Locale, count: number, forms: Forms): string {
  const rule = new Intl.PluralRules(intlTag[lang]).select(count);
  return fmt(forms[rule] ?? forms.other, { n: formatNumber(lang, count) });
}

export function formatNumber(lang: Locale, value: number): string {
  return new Intl.NumberFormat(intlTag[lang]).format(value);
}

export function formatRating(lang: Locale, value: number): string {
  return new Intl.NumberFormat(intlTag[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
}

/** TMDB dates are plain days, so they are formatted in UTC to avoid shifting by one. */
export function formatDate(lang: Locale, date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat(intlTag[lang], { dateStyle: "long", timeZone: "UTC" }).format(parsed);
}

/** The names of one day in the premiere calendar. */
export function formatDay(lang: Locale, day: string) {
  const parsed = new Date(`${day}T00:00:00Z`);
  const write = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlTag[lang], { ...options, timeZone: "UTC" }).format(parsed);
  return { weekday: write({ weekday: "short" }), date: write({ day: "numeric", month: "short" }), full: write({ weekday: "long", day: "numeric", month: "long" }) };
}

/** "December 21 – 27, 2026", from a Monday. */
export function formatWeek(lang: Locale, monday: string): string {
  const start = new Date(`${monday}T00:00:00Z`);
  return new Intl.DateTimeFormat(intlTag[lang], { dateStyle: "long", timeZone: "UTC" }).formatRange(start, new Date(start.getTime() + 6 * 86_400_000));
}

/** "S2 E5 · Dec 20", for the cards of new episodes. They are a few days old at most, so the year would only take room. */
export function formatEpisode(lang: Locale, t: Dictionary, { season, number, date }: LatestEpisode): string {
  const day = new Intl.DateTimeFormat(intlTag[lang], { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
  return `${fmt(t.rails.episode, { season, number })} · ${day}`;
}

export function formatRuntime(lang: Locale, minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (lang === "ar") return [h && `${h} س`, m && `${m} د`].filter(Boolean).join(" ") || "0 د";
  if (!h) return `${m} min`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function languageName(lang: Locale, code: string): string {
  try {
    return new Intl.DisplayNames([intlTag[lang]], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** A position in a video: 1:07, or 1:02:07 from one hour on. */
export function formatClock(seconds: number): string {
  const two = (n: number) => String(Math.floor(n)).padStart(2, "0");
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes}:${two(seconds % 60)}` : `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(seconds % 60)}`;
}
