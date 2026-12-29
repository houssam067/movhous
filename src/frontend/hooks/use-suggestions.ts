"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/shared/i18n/config";
import type { SearchType } from "@/backend/tmdb/search";
import type { SearchResult } from "@/shared/types/title";

export const DEBOUNCE_MS = 250;
export const MIN_LENGTH = 2;

type State = { key: string; status: "done" | "error"; results: SearchResult[] };

/** Asks for suggestions once typing pauses, and drops answers to earlier text. */
export function useSuggestions(input: string, lang: Locale, type: SearchType = "all") {
  const query = input.trim();
  const key = `${type}:${query}`;
  const [state, setState] = useState<State>({ key: "", status: "done", results: [] });
  const [attempt, setAttempt] = useState(0);
  const active = query.length >= MIN_LENGTH;

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/suggest?${new URLSearchParams({ q: query, lang, type })}`, { signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as { results: SearchResult[] };
        setState({ key, status: "done", results: data.results });
      } catch {
        if (!controller.signal.aborted) setState({ key, status: "error", results: [] });
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [active, key, query, type, lang, attempt]);

  const settled = state.key === key;
  return {
    active,
    status: !settled ? ("loading" as const) : state.status,
    // Earlier suggestions stay visible while the next ones load, so the list does not flicker.
    results: active && state.status === "done" ? state.results : [],
    retry: () => {
      setState({ key: "", status: "done", results: [] });
      setAttempt((a) => a + 1);
    },
  };
}
