"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GIVE_UP_MS, nextConnection, type Connection } from "@/frontend/lib/connection";
import { KEEP } from "@/frontend/lib/ping-line";
import { tmdbImageUrl } from "@/shared/lib/tmdb-image";

const FIRST_AFTER_MS = 3_000;
const EVERY_MS = 10_000;
/** A first slow result, or none, is checked once more soon. */
const AGAIN_MS = 5_000;
/** The first round fills the line, within a time limit: at least ROUNDS answers, and more while there is time. */
const ROUNDS = 3;
const FULL_ROUND_MS = 1_500;

/** Used when the page shows no picture yet. */
const SPARE = "/dXNAPwY7VrqMAo51EKhhCJfaGb5.jpg";

/** A small picture of the page itself, so no other server is contacted than the one that sends the artwork. */
function target(): string {
  const shown = document.querySelector<HTMLImageElement>('img[src^="https://image.tmdb.org/"][src$=".jpg"]')?.src;
  return tmdbImageUrl(`poster:${shown?.match(/\/[^/]+$/)?.[0] ?? SPARE}`, 92);
}

/** Milliseconds until a small picture has arrived, or null without an answer. The added number keeps it out of the cache. */
function time(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const image = new Image();
    const start = performance.now();
    const finish = (value: number | null) => {
      clearTimeout(timer);
      image.onload = image.onerror = null;
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), GIVE_UP_MS);
    image.onload = () => finish(performance.now() - start);
    image.onerror = () => finish(null);
    image.src = `${url}?ping=${Math.random().toString(36).slice(2)}`;
  });
}

const savesData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Measures how fast the visitor's connection answers. Nothing is stored. */
export function useConnection() {
  const [connection, setConnection] = useState<Connection | null>(null);
  /** The last answers in milliseconds, newest last, and how many there have been in all. */
  const [{ history, count }, setAnswers] = useState<{ history: number[]; count: number }>({ history: [], count: 0 });
  const [testing, setTesting] = useState(false);
  const running = useRef(false);

  const measure = useCallback(async (full: boolean) => {
    if (running.current) return;
    running.current = true;
    setTesting(true);
    const samples: (number | null)[] = [];
    if (navigator.onLine) {
      const url = target();
      if (full) {
        // The first request also has to connect, so it does not count.
        const reached = await time(url);
        const start = performance.now();
        const more = (i: number) => i < ROUNDS || (!savesData() && i < KEEP && performance.now() - start < FULL_ROUND_MS);
        for (let i = 0; more(i) && (reached !== null || i === 0); i++) samples.push(await time(url));
      } else samples.push(await time(url));
    }
    running.current = false;
    setTesting(false);
    const answers = samples.filter((s) => s !== null).map(Math.round);
    if (answers.length) setAnswers((a) => ({ history: [...a.history, ...answers].slice(-KEEP), count: a.count + answers.length }));
    setConnection((before) => nextConnection(before, samples, navigator.onLine));
  }, []);
  const test = useCallback(() => measure(true), [measure]);

  useEffect(() => {
    // Nothing is measured in a hidden tab. One that opened hidden is measured when it is first shown.
    let measured = false;
    const begin = () => {
      if (measured || document.visibilityState !== "visible") return;
      measured = true;
      test();
    };
    const first = setTimeout(begin, FIRST_AFTER_MS);
    const repeat = setInterval(() => measured && document.visibilityState === "visible" && !savesData() && measure(false), EVERY_MS);
    const offline = () => setConnection((before) => nextConnection(before, [], false));
    document.addEventListener("visibilitychange", begin);
    window.addEventListener("online", test);
    window.addEventListener("offline", offline);
    return () => {
      clearTimeout(first);
      clearInterval(repeat);
      document.removeEventListener("visibilitychange", begin);
      window.removeEventListener("online", test);
      window.removeEventListener("offline", offline);
    };
  }, [test, measure]);

  const unsure = connection?.slowInARow === 1 || connection?.state === "offline";
  useEffect(() => {
    if (!unsure) return;
    const again = setTimeout(test, AGAIN_MS);
    return () => clearTimeout(again);
  }, [unsure, test]);

  return { connection, history, count, testing, test };
}
