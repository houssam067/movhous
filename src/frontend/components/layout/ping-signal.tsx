import type { CSSProperties } from "react";
import { speedOf, type Connection, type ConnectionState } from "@/frontend/lib/connection";
import { LINE, linePoints, pingTime } from "@/frontend/lib/ping-line";

const COLORS: Record<ConnectionState, string> = { fast: "ping-fast", ok: "ping-wait", slow: "ping-wait", offline: "ping-gone" };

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

/** A speedometer: the further to the right the needle stands, the quicker the connection answers. */
export function PingGauge({ connection, className = "" }: { connection: Connection | null; className?: string }) {
  const state = connection?.state;
  const speed = speedOf(connection?.ms ?? null);
  return (
    <svg aria-hidden="true" data-ping={state ?? "waiting"} data-speed={speed} viewBox="0 0 28 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className={`h-4.5 w-7 shrink-0 ${state && state !== "fast" ? COLORS[state] : "text-snow"} ${className}`}>
      <path d="M3 15a11 11 0 0 1 22 0" opacity="0.3" />
      <path d="M3 15a11 11 0 0 1 22 0" pathLength="100" strokeDasharray="100 200" className="gauge-arc" style={{ strokeDashoffset: 100 - speed, opacity: speed ? 1 : 0 }} />
      <g className="gauge-needle" style={{ transform: `rotate(${speed * 1.8}deg)` }}><path d="M14 15H6.4" strokeWidth="1.8" /></g>
      <circle cx="14" cy="15" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * The time as a figure with its unit close to it. Its digits roll to the next time like those of an odometer. The place is as wide as three figures, so nothing moves around it.
 */
export function PingNumber({ ms, lang }: { ms: number | null; lang: string }) {
  const { figure, unit } = ms === null ? { figure: "–", unit: "" } : pingTime(ms, lang);
  return (
    <span aria-hidden="true" className="inline-flex min-w-[3.4em] items-baseline gap-1 tabular-nums">
      <span>
        {/* Counted from the right, so that the units stay the units when a place is added. */}
        {[...figure].map((sign, i) => /\d/.test(sign)
          ? <span key={`reel-${figure.length - i}`} className="reel" style={{ "--digit": sign } as CSSProperties}><span>{sign}</span></span>
          : <span key={`sign-${figure.length - i}`}>{sign}</span>)}
      </span>{" "}
      <span className="text-xs font-medium text-mute">{unit}</span>
    </span>
  );
}
