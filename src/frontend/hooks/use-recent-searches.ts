"use client";

import { SEARCHES_KEY } from "@/shared/lib/profiles";
import { createPersonalValue } from "./use-profiles";
import { useStoredValue } from "./use-stored-value";

const LIMIT = 6;
const EMPTY: string[] = [];

const store = createPersonalValue<string[]>(SEARCHES_KEY, (raw) => {
  if (!raw) return EMPTY;
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter((s): s is string => typeof s === "string").slice(0, LIMIT) : EMPTY;
  } catch {
    return EMPTY;
  }
});

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const useRecentSearches = () => useStoredValue(store, (searches) => searches);
export const addRecentSearch = (query: string) => store.set((list) => [query, ...list.filter((s) => !same(s, query))].slice(0, LIMIT));
export const removeRecentSearch = (query: string) => store.set((list) => list.filter((s) => !same(s, query)));
export const clearRecentSearches = () => store.set(() => []);
