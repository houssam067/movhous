"use client";

import { useRouter } from "next/navigation";
import { memo, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { button, quiet } from "@/frontend/components/ui/button";
import type { Dictionary } from "@/shared/i18n";
import { isRtl } from "@/shared/i18n/config";
import { fmt, formatDate, formatRating, plural } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { episodeHref } from "@/shared/lib/episode-href";
import { ENOUGH_VOTES, linesOf, SCALE, stepOf, type MapLine, type RatedEpisode, type RatingsMap } from "@/shared/lib/ratings";
import { cell, corner, head, mapRow, range, scroller, square } from "./ratings-look";

interface Props {
  series: { id: number; title: string };
  /** The id of the section's heading. */
  heading: string;
  /** The first seasons. Null when they could not be loaded. */
  first: RatingsMap | null;
}

/** A line and a column of the map. */
interface Place { line: number; column: number }

const placeOf = (target: EventTarget): { place: Place; link: HTMLAnchorElement } | null => {
  const found = target instanceof Element ? target.closest<HTMLAnchorElement>("a[data-line]") : null;
  return found && { place: { line: Number(found.dataset.line), column: Number(found.dataset.column) }, link: found };
};

const missing = (t: Dictionary, episode: RatedEpisode) => (episode.aired ? t.ratings.none : t.title.notAired);

/** One line of squares. It is drawn again only when it changes, so moving over hundreds of squares stays smooth. */
const Line = memo(function Line({ series, line, index, average, ranges, stop }: { series: Props["series"]; line: MapLine<RatedEpisode>; index: number; average: number | null; ranges: boolean; stop: number | null }) {
  const { lang, t } = useI18n();
  const season = `${t.title.season} ${line.season}`;
  const numbers = line.cells.map((e) => e?.number);
  return (
    <tr className={mapRow(line.first && index > 0 && ranges)}>
      <th scope="row" className={corner}>
        {line.first ? (
          <span className="flex items-baseline justify-between gap-2">
            <span className="font-semibold"><span aria-hidden="true" className="sm:hidden">{fmt(t.ratings.short, { season: line.season })}</span><span className="max-sm:sr-only">{season}</span></span>
            <span className="tabular-nums text-mute">{average === null ? "–" : formatRating(lang, average)}</span>
          </span>
        ) : <span className="sr-only">{season}</span>}
      </th>
      {ranges && <th scope="row" className={range}>{numbers.length > 1 ? `${numbers[0]}–${numbers.at(-1)}` : numbers[0]}</th>}
      {line.cells.map((episode, column) => {
        if (!episode) return <td key={column} className={cell} />;
        const rating = episode.rating === null ? null : formatRating(lang, episode.rating);
        const step = episode.rating === null ? null : stepOf(episode.rating);
        const name = [fmt(t.ratings.place, { season: line.season, number: episode.number }), episode.name, rating === null ? missing(t, episode) : fmt(t.ratings.outOf, { rating })].filter(Boolean).join(t.common.comma);
        return (
          <td key={column} className={cell}>
            <a
              href={episodeHref(lang, series, { season: line.season, episode: episode.number })}
              data-line={index}
              data-column={column}
              tabIndex={stop === column ? 0 : -1}
              aria-label={name}
              style={step ? { background: step.color, color: step.text } : undefined}
              className={`${square} outline-snow hover:outline-2 focus-visible:outline-2 focus-visible:outline-offset-1 ${step ? "" : "border border-snow/15 font-normal text-mute"}`}
            >
              {rating ?? "–"}
            </a>
          </td>
        );
      })}
    </tr>
  );
});

export function RatingsGrid({ series, heading, first }: Props) {
  const { lang, t } = useI18n();
  const router = useRouter();
  const [map, setMap] = useState(first);
  const [state, setState] = useState<"ready" | "loading" | "failed">(first ? "ready" : "failed");
  /** The one square the Tab key stops at. */
  const [stop, setStop] = useState<Place | null>(null);
  const [tip, setTip] = useState<Place | null>(null);
  const table = useRef<HTMLTableElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const focusLine = useRef<number | null>(null);
  const tipId = useId();

  const { columns, lines } = useMemo(() => linesOf(map?.seasons ?? []), [map]);
  const averages = useMemo(() => new Map(map?.seasons.map((x) => [x.number, x.average])), [map]);
  const at = (place: Place | null) => (place ? (lines[place.line]?.cells[place.column] ?? null) : null);
  const squareAt = ({ line, column }: Place) => table.current?.querySelector<HTMLAnchorElement>(`[data-line="${line}"][data-column="${column}"]`);
  const firstOf = (line: number): Place => ({ line, column: Math.max(0, lines[line]?.cells.findIndex(Boolean) ?? 0) });

  async function loadAll() {
    setState("loading");
    try {
      const response = await fetch(`/api/ratings/${series.id}?lang=${lang}`);
      if (!response.ok) throw new Error(String(response.status));
      const all: RatingsMap = await response.json();
      // The button goes away, so the focus moves on to the first line that was added.
      focusLine.current = map ? lines.length : 0;
      setMap(all);
      setState("ready");
    } catch {
      setState("failed");
    }
  }

  useEffect(() => {
    if (focusLine.current === null) return;
    table.current?.querySelector<HTMLAnchorElement>(`[data-line="${focusLine.current}"]`)?.focus({ preventScroll: true });
    focusLine.current = null;
  }, [map]);

  /** Puts the note above its square, inside the width of the section. */
  function placeTip(target: HTMLElement) {
    const note = bubble.current;
    const frame = note?.parentElement;
    if (!note || !frame) return;
    const box = target.getBoundingClientRect();
    const outer = frame.getBoundingClientRect();
    const left = box.left - outer.left + box.width / 2 - note.offsetWidth / 2;
    note.style.left = `${Math.round(Math.max(0, Math.min(left, outer.width - note.offsetWidth)))}px`;
    note.style.bottom = `${Math.round(outer.bottom - box.top + 8)}px`;
  }
  useEffect(() => {
    const target = tip && squareAt(tip);
    if (!target) return;
    placeTip(target);
    target.setAttribute("aria-describedby", tipId);
    return () => target.removeAttribute("aria-describedby");
  }, [tip, tipId]);

  function move(event: KeyboardEvent) {
    const from = placeOf(event.target)?.place;
    if (event.key === "Escape") return setTip(null);
    if (!from) return;
    const cells = lines[from.line].cells;
    const beside = (step: number) => {
      let column = from.column + step;
      while (column >= 0 && column < cells.length && !cells[column]) column += step;
      return cells[column] ? { line: from.line, column } : null;
    };
    const nearest = (line: number) => {
      const row = lines[line]?.cells;
      if (!row) return null;
      const known = row.flatMap((e, column) => (e ? [column] : []));
      const column = known.toSorted((a, b) => Math.abs(a - from.column) - Math.abs(b - from.column))[0];
      return column === undefined ? null : { line, column };
    };
    const line = event.ctrlKey ? (event.key === "Home" ? 0 : lines.length - 1) : from.line;
    const targets: Record<string, () => Place | null> = {
      ArrowRight: () => beside(isRtl(lang) ? -1 : 1),
      ArrowLeft: () => beside(isRtl(lang) ? 1 : -1),
      ArrowDown: () => nearest(from.line + 1),
      ArrowUp: () => nearest(from.line - 1),
      Home: () => firstOf(line),
      End: () => ({ line, column: lines[line].cells.findLastIndex(Boolean) }),
    };
    if (!(event.key in targets)) return;
    event.preventDefault();
    const next = targets[event.key]();
    if (next) squareAt(next)?.focus();
  }

  if (!map) {
    return (
      <div className={`flex flex-wrap items-center gap-4 ${quiet}`}>
        <p role="alert">{t.ratings.failed}</p>
        <button type="button" disabled={state === "loading"} className={button("ghost")} onClick={loadAll}>{state === "loading" ? t.common.loading : t.common.retry}</button>
      </div>
    );
  }

  const rate = (value: number) => formatRating(lang, value);
  const label = (step: number) => {
    const from = rate(SCALE[step].from);
    const next = SCALE[step + 1]?.from;
    if (!step) return fmt(t.ratings.below, { rating: rate(next) });
    return next ? `${from}–${rate(next - 0.1)}` : fmt(t.ratings.above, { rating: from });
  };
  const { best, bestSeason } = map;
  const summary = [
    best && fmt(best.name ? t.ratings.best : t.ratings.bestUnnamed, { name: best.name, place: fmt(t.rails.episode, { season: best.season, number: best.number }), rating: rate(best.rating) }),
    bestSeason && fmt(t.ratings.bestSeason, { season: bestSeason.number, rating: rate(bestSeason.average) }),
  ].filter(Boolean).join(" ");
  const shown = at(tip);
  const tab = at(stop) ? stop! : firstOf(0);

  return (
    <>
      {summary && <p className="mb-4 text-pretty">{summary}</p>}
      <ul aria-label={t.ratings.legend} className="mb-5 flex flex-wrap gap-x-5 gap-y-2 text-sm tabular-nums text-mute">
        {SCALE.map((step, i) => (
          <li key={step.from} className="flex items-center gap-2"><span aria-hidden="true" className="size-4 rounded-sm" style={{ background: step.color }} />{label(i)}</li>
        ))}
        {map.seasons.some((s) => s.episodes.some((e) => e.rating === null)) && (
          <li className="flex items-center gap-2"><span aria-hidden="true" className="grid size-4 place-items-center rounded-sm border border-snow/25 leading-none">–</span>{t.ratings.none}</li>
        )}
      </ul>
      <div className="relative">
        <div
          className={`group/map ${scroller}`}
          onScroll={(event) => {
            event.currentTarget.toggleAttribute("data-scrolled", event.currentTarget.scrollLeft !== 0);
            const target = tip && squareAt(tip);
            if (target) placeTip(target);
          }}
        >
          <table
            ref={table}
            role="grid"
            aria-labelledby={heading}
            aria-busy={state === "loading"}
            className="border-separate border-spacing-0"
            onKeyDown={move}
            onPointerOver={(event) => event.pointerType === "mouse" && setTip(placeOf(event.target)?.place ?? null)}
            onPointerLeave={() => setTip(null)}
            onFocus={(event) => {
              const found = placeOf(event.target);
              if (!found) return;
              setStop(found.place);
              if (found.link.matches(":focus-visible")) setTip(found.place);
            }}
            onBlur={() => setTip(null)}
            onClick={(event) => {
              const link = placeOf(event.target)?.link;
              // One router for hundreds of squares. A new tab is left to the browser.
              if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              setTip(null);
              router.push(link.getAttribute("href")!);
            }}
          >
            <thead>
              <tr>
                <th scope="col" className={`${head} ${corner}`}><span className="sr-only">{t.title.season}, </span><span className="block text-end">{t.ratings.average}</span></th>
                {columns === null
                  ? <th scope="col" className={`${head} ${range}`}><span className="sr-only">{t.title.episodesLabel}</span></th>
                  : Array.from({ length: columns }, (_, i) => <th key={i} scope="col" className={`${head} ${cell} text-center font-normal tabular-nums`}>{i + 1}</th>)}
              </tr>
            </thead>
            <tbody>
              {lines.map((line, y) => (
                <Line
                  key={`${line.season}-${line.first ? 0 : y}`}
                  series={series}
                  line={line}
                  index={y}
                  average={averages.get(line.season) ?? null}
                  ranges={columns === null}
                  stop={tab.line === y ? tab.column : null}
                />
              ))}
            </tbody>
          </table>
        </div>
        <div ref={bubble} role="tooltip" className={`pointer-events-none absolute left-0 z-2 w-max max-w-64 rounded-md border border-line bg-raise px-3 py-2 text-sm transition-opacity duration-150 ${shown ? "opacity-100" : "invisible opacity-0"}`}>
          {shown && tip && (
            <>
              <p className="font-bold">{shown.name || fmt(t.title.episodeN, { n: shown.number })}</p>
              <p id={tipId} className="tabular-nums text-mute">
                <span className="block">{shown.rating === null ? missing(t, shown) : `${rate(shown.rating)} · ${plural(lang, shown.votes, t.title.votes)}`}</span>
                {shown.date && <span className="block">{formatDate(lang, shown.date)}</span>}
              </p>
            </>
          )}
        </div>
      </div>
      {map.seasons.length < map.total && (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <button type="button" disabled={state === "loading"} className={button("ghost")} onClick={loadAll}>{fmt(t.ratings.all, { n: map.total })}</button>
          {state === "failed" && <p role="alert" className="text-mute">{t.ratings.failed}</p>}
        </div>
      )}
      <p className="mt-4 text-sm text-mute">{t.ratings.source}{summary && ` ${fmt(t.ratings.enough, { n: ENOUGH_VOTES })}`}</p>
    </>
  );
}
