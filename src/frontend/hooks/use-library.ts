"use client";

import { useI18n } from "@/frontend/i18n/provider";
import { add, clear, has, parseLibrary, remove, STORAGE_KEY, type Library, type ListName, type SavedTitle } from "@/shared/lib/library";
import { showToast } from "@/frontend/lib/toast";
import type { MediaType } from "@/shared/types/title";
import { activeProfile, createPersonalValue } from "./use-profiles";
import { useStoredValue } from "./use-stored-value";

export const libraryStore = createPersonalValue<Library>(STORAGE_KEY, parseLibrary);

export const useSavedList = (list: ListName) => useStoredValue(libraryStore, (library) => library[list]);
export const useIsSaved = (list: ListName, title: { type: MediaType; id: number }) => useStoredValue(libraryStore, (library) => has(library, list, title));

export const recordView = (title: SavedTitle) => libraryStore.set((library) => add(library, "history", title));

/** List changes with their notifications. */
export function useLibraryActions() {
  const { t } = useI18n();
  const text = {
    favorites: { added: t.toast.addedFavorite, removed: t.toast.removedFavorite },
    watchlist: { added: t.toast.addedWatchlist, removed: t.toast.removedWatchlist },
    history: { added: "", removed: t.toast.removedHistory },
  };

  /** Applies a change that can be undone from the notification. */
  const change = (list: ListName, update: (library: Library) => Library, message: string, undoable: boolean) => {
    const before = libraryStore.get()[list];
    const owner = activeProfile();
    if (!libraryStore.set(update)) return showToast(t.toast.storageFailed);
    showToast(message, undoable ? { label: t.toast.undo, run: () => activeProfile() === owner && libraryStore.set((library) => ({ ...library, [list]: before })) } : undefined);
  };

  return {
    toggle(list: "favorites" | "watchlist", title: SavedTitle) {
      const saved = has(libraryStore.get(), list, title);
      change(list, (l) => (saved ? remove(l, list, title) : add(l, list, title)), saved ? text[list].removed : text[list].added, saved);
    },
    remove: (list: ListName, title: SavedTitle) => change(list, (l) => remove(l, list, title), text[list].removed, true),
    clear: (list: ListName) => change(list, (l) => clear(l, list), t.toast.cleared, true),
  };
}
