"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";
import { dayOf, follow, FOLLOW_LIMIT, FOLLOWS_KEY, isFollowed, markSeen, parseFollows, unfollow, type Followed, type News, type ShowNews } from "@/shared/lib/follows";
import { showToast } from "@/frontend/lib/toast";
import { activeProfile, createPersonalValue } from "./use-profiles";
import { useStoredValue } from "./use-stored-value";

export const followsStore = createPersonalValue<Followed[]>(FOLLOWS_KEY, parseFollows);
export const useFollows = () => useStoredValue(followsStore, (list) => list);
export const useIsFollowed = (id: number) => useStoredValue(followsStore, (list) => isFollowed(list, id));

/** Changes with their notifications. */
export function useFollowActions() {
  const { t } = useI18n();
  const stop = (title: CardTitle) => {
    const owner = activeProfile();
    const before = followsStore.get();
    if (!followsStore.set((list) => unfollow(list, title.id))) return showToast(t.toast.storageFailed);
    showToast(fmt(t.follows.stopped, { title: title.title }), { label: t.toast.undo, run: () => activeProfile() === owner && followsStore.set(() => before) });
  };
  return {
    stop,
    toggle(title: CardTitle) {
      const list = followsStore.get();
      if (isFollowed(list, title.id)) return stop(title);
      if (list.length >= FOLLOW_LIMIT) return showToast(fmt(t.follows.full, { n: FOLLOW_LIMIT }));
      if (!followsStore.set((l) => follow(l, title, Date.now()))) return showToast(t.toast.storageFailed);
      showToast(fmt(t.follows.started, { title: title.title }));
    },
    allSeen: () => {
      if (!followsStore.set((list) => markSeen(list, state.today || dayOf(Date.now())))) showToast(t.toast.storageFailed);
    },
  };
}

/* ---------- What TMDB says about them. Kept for as long as the page is open, and shared by all who show it. ---------- */

const ASK_AGAIN = 60 * 60 * 1000;
const RETRY = 5 * 60 * 1000;
interface Known extends ShowNews { since: string }
interface State { lang: string; today: string; at: number; /** When something could last not be loaded. */ failedAt: number; shows: Record<number, Known>; failed: number[]; busy: boolean }
const NOTHING: State = { lang: "", today: "", at: 0, failedAt: 0, shows: {}, failed: [], busy: false };
let state = NOTHING;
const listeners = new Set<() => void>();
const setState = (next: State) => { state = next; listeners.forEach((l) => l()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => void listeners.delete(listener); };

/** Asks only for what is not known yet, or for everything after an hour. */
async function ask(list: Followed[], lang: string) {
  if (state.busy || !list.length) return;
  const old = state.lang !== lang || Date.now() - state.at > ASK_AGAIN;
  const kept = old ? {} : state.shows;
  const wanted = list.filter(({ title, seen }) => !(kept[title.id]?.since <= seen) && (old || !state.failed.includes(title.id) || Date.now() - state.failedAt > RETRY));
  if (!wanted.length) return;
  setState({ ...state, busy: true });
  const ids = wanted.map((f) => f.title.id);
  try {
    const response = await fetch(`/api/follows?${new URLSearchParams({ shows: wanted.map((f) => `${f.title.id}.${f.seen}`).join(","), lang })}`);
    if (!response.ok) throw new Error(String(response.status));
    const { today, shows }: News = await response.json();
    const found = Object.fromEntries(shows.map((s) => [s.id, { ...s, since: wanted.find((f) => f.title.id === s.id)!.seen }]));
    setState({ lang, today, at: old ? Date.now() : state.at, shows: { ...kept, ...found }, failed: ids.filter((id) => !found[id]), failedAt: Date.now(), busy: false });
  } catch {
    // The dates that are known stay. The rest is asked for again later.
    setState({ ...state, lang, at: old ? Date.now() - ASK_AGAIN + RETRY : state.at, failed: ids, failedAt: Date.now(), busy: false });
  }
}

export interface FollowedNews { follow: Followed; fresh: ShowNews["aired"]; next: ShowNews["next"]; state: "known" | "loading" | "failed" }

/** The series that are followed, with what is new in each. `watch` is for the one place that also asks. */
export function useNews(watch = false): { list: FollowedNews[]; unseen: number } {
  const { lang } = useI18n();
  const follows = useFollows();
  const now = useSyncExternalStore(subscribe, () => state, () => NOTHING);

  useEffect(() => {
    if (!watch) return;
    const look = () => { if (document.visibilityState === "visible") void ask(followsStore.get(), lang); };
    look();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [watch, follows, lang, now.busy]);

  return useMemo(() => {
    const list = follows.map((f): FollowedNews => {
      const known = now.shows[f.title.id];
      return { follow: f, fresh: known?.aired.filter((e) => e.date > f.seen) ?? [], next: known?.next ?? null, state: known ? "known" : now.failed.includes(f.title.id) ? "failed" : "loading" };
    });
    return { list, unseen: list.reduce((n, s) => n + s.fresh.length, 0) };
  }, [follows, now]);
}
