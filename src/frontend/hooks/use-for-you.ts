"use client";

import { useEffect, useState } from "react";
import type { CardTitle } from "@/shared/lib/card";
import { sameTitle, type SavedTitle } from "@/shared/lib/library";
import { SUGGESTIONS_KEY } from "@/shared/lib/profiles";
import { MAX_SEEDS, seedKey, type SeedKind } from "@/shared/lib/recommend";
import { useFollows } from "./use-follows";
import { useSavedList } from "./use-library";
import { createPersonalValue } from "./use-profiles";
import { useStoredValue } from "./use-stored-value";
import { useWatching } from "./use-watching";

const suggestionsStore = createPersonalValue<boolean>(SUGGESTIONS_KEY, (raw) => raw !== "false");
export const useSuggestionsOn = () => useStoredValue(suggestionsStore, (on) => on);
export const setSuggestions = (on: boolean) => suggestionsStore.set(() => on);

export interface Source { title: SavedTitle; kind: SeedKind }
export type Suggested = CardTitle & { /** The key of the title that led to it. */ from: string };

/** What suggestions start from, the most telling first, and what they must leave out. */
export function useSources(): { sources: Source[]; known: SavedTitle[] } {
  const watching = useWatching();
  const favorites = useSavedList("favorites");
  const watchlist = useSavedList("watchlist");
  const history = useSavedList("history");
  const follows = useFollows();
  const of = (kind: SeedKind, titles: SavedTitle[]) => titles.map((title) => ({ title, kind }));
  const own = [...of("watched", watching.map((w) => w.title)), ...of("added", [...favorites, ...watchlist]), ...of("followed", follows.map((f) => f.title))];
  // What someone watched, liked or follows says more than what they only opened.
  const sources = [...own, ...of("opened", history)].filter((s, i, all) => all.findIndex((other) => sameTitle(other.title, s.title)) === i);
  return { sources, known: own.map((s) => s.title) };
}

/** Asks this site for titles close to these. The answer stays until there is one for the new sources. */
export function useSuggested(sources: Source[], lang: string) {
  const used = sources.slice(0, MAX_SEEDS);
  const seeds = used.map((s) => seedKey(s.title)).join(",");
  const [answer, setAnswer] = useState<{ seeds: string; results: Suggested[] | null }>({ seeds: "", results: [] });
  useEffect(() => {
    if (!seeds) return;
    const controller = new AbortController();
    fetch(`/api/recommend?${new URLSearchParams({ seeds, lang })}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data: { results: Suggested[] }) => setAnswer({ seeds, results: data.results }))
      .catch(() => { if (!controller.signal.aborted) setAnswer({ seeds, results: null }); });
    return () => controller.abort();
  }, [seeds, lang]);
  return { loading: seeds !== "" && answer.seeds !== seeds, failed: answer.seeds === seeds && answer.results === null, results: seeds ? answer.results ?? [] : [] };
}

export const leaveOut = <T extends CardTitle>(titles: T[], known: SavedTitle[]) => titles.filter((title) => !known.some((k) => sameTitle(k, title)));
