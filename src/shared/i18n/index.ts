import { ar } from "./ar";
import type { Locale } from "./config";
import { en, type Dictionary } from "./en";

/**
 * Titles and names inside an Arabic sentence are often in Latin letters. The invisible signs around each one keep its
 * own direction and leave the sentence in order. A link in a mail must stay free of them.
 */
function isolate<T>(value: T): T {
  if (typeof value === "string") return value.replace(/\{(?!link\})\w+\}/g, "\u2068$&\u2069") as T;
  if (Array.isArray(value)) return value.map(isolate) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, isolate(inner)])) as T;
  return value;
}

const dictionaries: Record<Locale, Dictionary> = { en, ar: isolate(ar) };

export const getDictionary = (lang: Locale): Dictionary => dictionaries[lang];
export type { Dictionary };
