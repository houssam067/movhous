"use client";

import { parseProgress, PROGRESS_KEY, updateProgress, type TrailerProgress } from "@/shared/lib/progress";
import { sameTitle } from "@/shared/lib/library";
import type { MediaType } from "@/shared/types/title";
import { createPersonalValue } from "./use-profiles";
import { useStoredValue } from "./use-stored-value";

export const progressStore = createPersonalValue<TrailerProgress[]>(PROGRESS_KEY, parseProgress);

export const useProgress = () => useStoredValue(progressStore, (list) => list);
export const saveProgress = (entry: Parameters<typeof updateProgress>[1]) => progressStore.set((list) => updateProgress(list, entry));
export const removeProgress = (title: { type: MediaType; id: number }) => progressStore.set((list) => list.filter((p) => !sameTitle(p.title, title)));
/** The saved second of one video, or 0. */
export const savedTime = (video: string) => progressStore.get().find((p) => p.video === video)?.time ?? 0;
