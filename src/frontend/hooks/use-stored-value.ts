"use client";

import { useSyncExternalStore } from "react";

export interface StoredValue<T> {
  subscribe: (listener: () => void) => () => void;
  get: () => T;
  /** Returns false when the browser refused to save. */
  set: (update: (current: T) => T) => boolean;
  /** Tells every component to look again, after the text was changed from outside. */
  notify: () => void;
  empty: T;
}

/**
 * A value kept in localStorage and shared by every component and every open tab. The key may depend on something
 * else, such as the profile in use; `keyChanges` then tells when.
 */
export function createStoredValue<T>(key: string | (() => string), parse: (raw: string | null) => T, keyChanges?: StoredValue<T>["subscribe"]): StoredValue<T> {
  const keyNow = typeof key === "string" ? () => key : key;
  const listeners = new Set<() => void>();
  const empty = parse(null);
  let cachedRaw: string | null | undefined;
  let cached = empty;

  const read = (): T => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(keyNow());
    } catch {
      return cached;
    }
    // The same object is returned until the text changes, which React requires.
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cached = parse(raw);
    }
    return cached;
  };

  const tell = () => listeners.forEach((l) => l());
  const onStorage = (event: StorageEvent) => {
    if (event.key === keyNow() || event.key === null) tell();
  };
  let stopKey: (() => void) | undefined;

  return {
    empty,
    get: read,
    notify: tell,
    set(update) {
      try {
        localStorage.setItem(keyNow(), JSON.stringify(update(read())));
      } catch {
        return false;
      }
      tell();
      return true;
    },
    subscribe(listener) {
      if (!listeners.size) {
        window.addEventListener("storage", onStorage);
        stopKey = keyChanges?.(tell);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size) return;
        window.removeEventListener("storage", onStorage);
        stopKey?.();
      };
    },
  };
}

export function useStoredValue<T, S>(store: StoredValue<T>, select: (value: T) => S): S {
  return useSyncExternalStore(store.subscribe, () => select(store.get()), () => select(store.empty));
}

const noop = () => () => {};
/** False on the server and during hydration, then true. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);
