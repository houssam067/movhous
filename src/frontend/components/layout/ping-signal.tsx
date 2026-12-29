"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { Connection, ConnectionState } from "@/frontend/lib/connection";
import { prefersReducedMotion } from "@/frontend/lib/motion";
import { LINE, linePoints, lineSeconds, pingTime, runFrames } from "@/frontend/lib/ping-line";

const COLORS: Record<ConnectionState, string> = { fast: "ping-fast", ok: "ping-wait", slow: "ping-wait", offline: "ping-gone" };

/** The point and its tail: size, strength, and how far behind the point each part is, in milliseconds. */
const TRAIN = [[3.5, 1, 0], [2.75, 0.8, 35], [2.25, 0.6, 70], [2, 0.45, 105], [1.75, 0.3, 140]] as const;

interface Reading { connection: Connection | null; history: number[] }

/** The line through the last measurements. Large, it stands still in the small window. */
export function PingLine({ connection, history, large = false, className = "" }: Reading & { large?: boolean; className?: string }) {
  const state = connection?.state;
  const points = linePoints(history);
  const live = connection !== null && state !== "offline" && points.length > 1;
  return (
    <svg aria-hidden="true" data-ping={state ?? "waiting"} viewBox={`0 0 ${LINE.width} ${LINE.height}`} fill="none" stroke="currentColor" strokeWidth={large ? 0.45 : 1.5} strokeLinecap="round" strokeLinejoin="round" className={`${state ? COLORS[state] : "text-mute"} ${className}`}>
      {live ? <polyline points={points.map((p) => p.join(" ")).join(" ")} opacity={large ? 1 : 0.75} />
        : state === "offline" ? <path d="M4 10H24M33 10H40M26.5 13.5l4-7" />
        : <path d="M4 10H40" opacity="0.6" />}
      {live && large && <circle cx={points[points.length - 1][0]} cy={points[points.length - 1][1]} r="0.9" fill="currentColor" stroke="none" />}
    </svg>
  );
}

/**
 * The small live line. A point runs along it, quicker the quicker the connection answers. Only position and opacity
 * move, so the browser does it without work for the page.
 */
export function PingSignal({ connection, history, count, className }: Reading & { count: number; className: string }) {
  const line = useRef<HTMLDivElement>(null);
  const train = useRef<HTMLDivElement>(null);
  const pulse = useRef<HTMLSpanElement>(null);
  const before = useRef(count);
  /** The part of its way the point had reached when the line last changed. */
  const progress = useRef({ at: 0 });
  const live = connection !== null && connection.state !== "offline" && history.length > 1;
  const ms = connection?.ms ?? null;

  // Before paint, or the new shape would show for one frame at its end place.
  useLayoutEffect(() => {
    const added = count - before.current;
    before.current = count;
    if (added <= 0 || prefersReducedMotion()) return;
    const from = added === 1 ? `translateX(${LINE.step}px)` : "scaleY(0)";
    line.current?.animate([{ transform: from }, { transform: "none" }], { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }, [count]);

  useEffect(() => {
    if (!live || ms === null || prefersReducedMotion() || !train.current) return;
    const reached = progress.current;
    const points = linePoints(history);
    const frames = runFrames(points);
    const duration = lineSeconds(ms) * 1000;
    const animations = [...train.current.children].map((part, i) => {
      const run = part.animate(frames, { duration, iterations: Infinity });
      run.currentTime = duration * (1 + reached.at) - TRAIN[i][2];
      return run;
    });
    const [x, y] = points[points.length - 1];
    const place = `translate(${x}px, ${y}px)`;
    pulse.current?.animate([{ transform: `${place} scale(1)`, opacity: 0.8 }, { transform: `${place} scale(3)`, opacity: 0 }], { duration: 900, delay: 300, easing: "ease-out" });
    return () => {
      reached.at = (Number(animations[0].currentTime) % duration) / duration;
      animations.forEach((run) => run.cancel());
    };
  }, [live, ms, history]);

  return (
    // Where there is less room, the older end of the line is cut off.
    <div aria-hidden="true" className={`relative h-5 shrink-0 overflow-hidden ${className}`}>
      <div className={`absolute right-0 top-0 h-5 w-11 ${connection ? COLORS[connection.state] : ""}`}>
        <div ref={line} style={{ transformOrigin: `0 ${LINE.low}px` }}><PingLine connection={connection} history={history} className="block h-5 w-11" /></div>
        {live && (
          <>
            <div ref={train}>{TRAIN.map(([size, strength], i) => (
              <span key={size} data-run className="absolute left-0 top-0 opacity-0"><span className={`block rounded-full ${i ? "bg-current" : "bg-snow"}`} style={{ width: size, height: size, margin: -size / 2, opacity: strength }} /></span>
            ))}</div>
            <span ref={pulse} className="absolute -left-0.5 -top-0.5 size-1 rounded-full bg-current opacity-0" />
          </>
        )}
      </div>
    </div>
  );
}

/** The time as a figure and its unit, always as wide as three figures. */
export function PingNumber({ ms, lang }: { ms: number | null; lang: string }) {
  const { figure, unit } = ms === null ? { figure: "–", unit: "" } : pingTime(ms, lang);
  return (
    <span aria-hidden="true" className="inline-flex items-baseline gap-0.5 tabular-nums">
      <span key={figure} className="ping-figure min-w-[3ch] text-right">{figure}</span>{" "}
      <span className="min-w-[1.75em] text-xs text-mute">{unit}</span>
    </span>
  );
}
