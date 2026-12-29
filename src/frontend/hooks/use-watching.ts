"use client";

import { sameTitle } from "@/shared/lib/library";
import { DEFAULT_SETTINGS, parseSettings, PLAYER_KEY, type PlayerSettings } from "@/frontend/lib/player-settings";
import { parseWatching, updateWatching, WATCHING_KEY, type Watching } from "@/shared/lib/watching";
import type { MediaType } from "@/shared/types/title";
import { createPersonalValue } from "./use-profiles";
import { createStoredValue, useStoredValue } from "./use-stored-value";

export const watchingStore = createPersonalValue<Watching[]>(WATCHING_KEY, parseWatching);
const settings = createStoredValue<PlayerSettings>(PLAYER_KEY, parseSettings);

export const useWatching = () => useStoredValue(watchingStore, (list) => list);
export const saveWatching = (entry: Parameters<typeof updateWatching>[1]) => watchingStore.set((list) => updateWatching(list, entry));
export const removeWatching = (title: { type: MediaType; id: number }) => watchingStore.set((list) => list.filter((w) => !sameTitle(w.title, title)));
/** Where a title was left, or null. */
export const watchingOf = (title: { type: MediaType; id: number }) => watchingStore.get().find((w) => sameTitle(w.title, title)) ?? null;
export const useWatchingOf = (title: { type: MediaType; id: number }) => useStoredValue(watchingStore, (list) => list.find((w) => sameTitle(w.title, title)) ?? null);

export const usePlayerSettings = () => useStoredValue(settings, (value) => value);
/** For event handlers and effects, which need the value of this moment. */
export const playerSettings = () => settings.get();
export const savePlayerSettings = (change: Partial<PlayerSettings>) => settings.set((value) => ({ ...DEFAULT_SETTINGS, ...value, ...change }));
