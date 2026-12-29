"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Select } from "@/frontend/components/ui/select";
import { SheetSelect } from "@/frontend/components/ui/sheet-select";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { useHydrated } from "@/frontend/hooks/use-stored-value";
import { usePlayerSettings } from "@/frontend/hooks/use-watching";
import { fmt, plural } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { episodeHref } from "@/shared/lib/episode-href";
import { plainClick } from "@/frontend/lib/plain-click";
import { sameEpisode, type EpisodeRef } from "@/shared/lib/playback";
import type { Episode } from "@/shared/types/title";

/** Specials are season 0 and come last. */
const rank = (ref: EpisodeRef) => (ref.season || Infinity) * 10_000 + ref.episode;

interface Props {
  series: { type: "tv"; id: number; title: string };
  company?: string | null;
  seasons: { number: number; name: string; count: number }[];
  /** The episode of this page. Without one this is the list of a series, on its own page. */
  at?: EpisodeRef;
  /** The season shown first. The one of the episode, when there is one. */
  first?: number;
  /** The episodes of that season. Null when they could not be loaded. */
  episodes: Episode[] | null;
  /** The episodes that play on the site. The others have their trailers in the theater. */
  playable: EpisodeRef[];
  /** In the theater: brings the episode in without leaving the page. */
  onChoose?: (at: EpisodeRef) => void;
}

type Entry = Pick<Episode, "number" | "name" | "overview" | "still" | "date" | "runtime">;

/** The list of episodes, the same on the page of a series, in the theater and beside our own player. Beside a screen, where the switch for it is, spoiler mode blurs every later episode. */
export function EpisodePanel({ series, company, seasons: known, at, first = at?.season ?? 1, episodes: own, playable, onChoose }: Props) {
  const theater = onChoose !== undefined;
  const { lang, t } = useI18n();
  const ready = useHydrated();
  const { spoilerMode } = usePlayerSettings();
  const id = useId();
  const [open, setOpen] = useState(true);
  const [number, setNumber] = useState(first);
  const [shown, setShown] = useState({ season: first, episodes: own ?? [] });
  const [state, setState] = useState<"ready" | "loading" | "failed">(own ? "ready" : "failed");
  const latest = useRef(0);
  const byHand = useRef(false);
  const list = useRef<HTMLDivElement>(null);

  const [place, setPlace] = useState(at);
  const [pressed, setPressed] = useState<EpisodeRef | null>(null);
  const chosen = (theater && pressed) || at;
  if (at && !sameEpisode(place, at)) {
    setPlace(at);
    setPressed(null);
    setNumber(at.season);
    setShown({ season: at.season, episodes: own ?? [] });
    setState("ready");
  }

  useEffect(() => {
    latest.current++;
    const box = list.current;
    const stays = byHand.current;
    byHand.current = false;
    if (stays) return;
    const current = box?.querySelector<HTMLElement>("[data-current]");
    if (!box || !current) return;
    const top = current.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + current.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - 6;
  }, [at?.season, at?.episode]);

  function press(event: MouseEvent, ref: EpisodeRef) {
    if (!onChoose || !plainClick(event)) return;
    event.preventDefault();
    if (sameEpisode(ref, chosen)) return;
    byHand.current = true;
    setPressed(ref);
    onChoose(ref);
  }

  async function show(season: number) {
    const request = ++latest.current;
    setNumber(season);
    if (own && season === first) {
      setShown({ season, episodes: own });
      setState("ready");
      return;
    }
    setState("loading");
    try {
      const response = await fetch(`/api/season/${series.id}/${season}?lang=${lang}`);
      if (!response.ok) throw new Error(String(response.status));
      const found: { episodes: Episode[] } = await response.json();
      if (request !== latest.current) return;
      setShown({ season, episodes: found.episodes });
      setState("ready");
    } catch {
      if (request === latest.current) setState("failed");
    }
  }

  const missing: Entry[] = playable
    .filter((ref) => ref.season === shown.season && !shown.episodes.some((e) => e.number === ref.episode))
    .map((ref) => ({ number: ref.episode, name: "", overview: "", still: null, date: null, runtime: null }));
  const entries: Entry[] = [...shown.episodes, ...missing].sort((a, b) => a.number - b.number);
  const canPlay = (episode: Pick<Entry, "number">) =>
    playable.some((p) => sameEpisode(p, { season: shown.season, episode: episode.number })) || true;
  const seasons = known.some((s) => s.number === first) ? known : [...known, { number: first, name: `${t.title.season} ${first}`, count: shown.episodes.length }];
  const choices = [...seasons].sort((a, b) => (a.number || Infinity) - (b.number || Infinity)).map((s) => ({ value: String(s.number), label: s.count ? `${s.name} (${plural(lang, s.count, t.title.episodes)})` : s.name }));
  const total = seasons.find((s) => s.number === shown.season)?.count || entries.length;
  const progress = shown.season === at?.season ? `${at.episode}/${total}` : plural(lang, total, t.title.episodes);

  return (
    <section aria-labelledby={at && id} aria-label={at ? undefined : t.title.episodesLabel} className="min-w-0">
      <div className="overflow-hidden rounded-panel border border-line bg-pit">
        {at && <h2 id={id}>
          <button type="button" aria-expanded={open} aria-controls={`${id}-list`} onClick={() => setOpen(!open)} className="flex w-full items-center gap-4 bg-raise px-4 py-3 text-start">
            <span className="min-w-0 flex-1">
              <span dir="auto" className="block truncate font-bold">{series.title}</span>
              <span className="block truncate text-sm font-normal text-mute">{[company, total ? progress : null].filter(Boolean).join(" · ")}</span>
            </span>
            <Icon name="down" className={`size-5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        </h2>}
        <div id={`${id}-list`} hidden={!open}>
          <div className="border-b border-line p-3">
            <SheetSelect label={t.title.season} options={choices} value={String(number)} disabled={!ready} onChoose={(value) => show(Number(value))} className="md:hidden" />
            <Select
              label={t.title.season}
              className="max-md:hidden [&>span:first-child]:sr-only"
              options={choices}
              value={number}
              disabled={!ready}
              onChange={(event) => show(Number(event.target.value))}
            />
          </div>
          <p role="status" className="sr-only">{state === "loading" ? t.common.loading : ""}</p>
          {state === "failed" ? (
            <div className="flex flex-wrap items-center gap-4 p-4 text-mute">
              <p role="alert">{t.title.episodesFailed}</p>
              <button type="button" className={button("ghost")} onClick={() => show(number)}>{t.common.retry}</button>
            </div>
          ) : entries.length ? (
            <div ref={list} role="group" tabIndex={0} aria-label={t.title.episodesLabel} aria-busy={state === "loading"} className="max-h-[29rem] overflow-y-auto overscroll-contain p-1.5 transition-opacity [scrollbar-color:var(--color-mute)_transparent] [scrollbar-width:thin] focus-visible:-outline-offset-2 aria-busy:opacity-50">
              <ol>
                {entries.map((episode) => {
                  const ref = { season: shown.season, episode: episode.number };
                  const current = sameEpisode(ref, chosen);
                  const plays = canPlay(episode);
                  const later = chosen !== undefined && (ref.season === chosen.season ? ref.episode > chosen.episode : rank(ref) > rank(chosen));
                  const secret = spoilerMode && later;
                  const blur = secret ? "select-none blur-sm" : "";
                  const row = "grid w-full grid-cols-[1.5rem_6rem_1fr] items-center gap-3 rounded-md px-1.5 py-2.5 sm:grid-cols-[2rem_8.5rem_1fr]";
                  const content = (
                    <>
                      <span aria-hidden="true" className="text-center text-mute">{episode.number}</span>
                      <span className="zoom relative block aspect-video overflow-hidden rounded-md bg-raise">
                        <span className={`absolute inset-0 ${blur}`}>
                          <TmdbImage kind="still" path={episode.still} alt="" sizes="9rem" fallback={<span className="absolute inset-0 grid place-items-center text-mute"><Icon name="tv" className="size-6" /></span>} />
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span aria-hidden={secret || undefined} className={`block ${blur}`}>
                          <span dir="auto" className="line-clamp-1 font-bold">{episode.name || fmt(t.title.episodeN, { n: episode.number })}</span>
                          <span dir="auto" className="mt-0.5 line-clamp-2 max-w-[80ch] text-sm text-mute">{episode.overview || t.title.noDescription}</span>
                        </span>
                      </span>
                    </>
                  );
                  return (
                    <li key={episode.number} data-episode={episode.number} data-current={current || undefined}>
                      <Link
                        replace={Boolean(at) && plays !== theater}
                        scroll={!theater || plays}
                        onClick={(event) => press(event, ref)}
                        href={episodeHref(lang, series, ref)}
                        aria-current={current ? "page" : undefined}
                        className={`zoom-row ${row} transition-colors hover:bg-raise aria-[current=page]:bg-raise`}
                      >
                        <span className="sr-only">{fmt(t.rails.episode, { season: ref.season, number: ref.episode })}: </span>
                        {content}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <p className="p-4 text-mute">{t.title.noEpisodes}</p>
          )}
        </div>
      </div>
    </section>
  );
}