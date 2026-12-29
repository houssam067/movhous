"use client";

import { TitleLink } from "@/frontend/components/title/title-link";
import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { TitleReveal } from "@/frontend/components/motion/title-reveal";
import { SaveButton } from "@/frontend/components/title/save-button";
import { WatchFirst } from "@/frontend/components/title/watch-film";
import { actionRow, button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Notice } from "@/frontend/components/ui/notice";
import { Poster } from "@/frontend/components/ui/poster";
import { Rating } from "@/frontend/components/ui/rating";
import { Select } from "@/frontend/components/ui/select";
import { MOOD_IDS, type MoodId } from "@/shared/config/moods";
import { createStoredValue, useStoredValue } from "@/frontend/hooks/use-stored-value";
import { fmt, formatRuntime } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { RATING_OPTIONS, RUNTIME_OPTIONS } from "@/shared/lib/filters";
import { theaterPath, titlePath } from "@/shared/lib/paths";
import { pickReasons } from "@/frontend/lib/pick-reasons";
import type { PickOutcome } from "@/backend/tmdb/pick";
import type { Genre, MediaType } from "@/shared/types/title";
import { prefersReducedMotion } from "@/frontend/lib/motion";

interface Settings {
  type: MediaType;
  mood: MoodId | null;
  genre: number | null;
  minRating: number | null;
  maxRuntime: number | null;
}

const DEFAULTS: Settings = { type: "movie", mood: null, genre: null, minRating: null, maxRuntime: null };
const numberOrNull = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** Remembers the last settings in this browser. */
const settingsStore = createStoredValue<Settings>("rideau:pick:v1", (raw) => {
  if (!raw) return DEFAULTS;
  try {
    const data = (JSON.parse(raw) ?? {}) as Partial<Settings>;
    return {
      type: data.type === "tv" ? "tv" : "movie",
      mood: MOOD_IDS.find((m) => m === data.mood) ?? null,
      genre: numberOrNull(data.genre),
      minRating: numberOrNull(data.minRating),
      maxRuntime: numberOrNull(data.maxRuntime),
    };
  } catch {
    return DEFAULTS;
  }
});

const spinner = <span aria-hidden="true" className="spinner size-4 rounded-full border-2 border-snow/30 border-t-snow" />;

/** The stage before the first pick: a closed curtain under its valance, lit from the front. */
const ClosedStage = () => (
  <div aria-hidden="true" className="lights-down relative hidden h-full min-h-128 overflow-hidden rounded-panel lg:block">
    <div className="curtain absolute inset-0" />
    <div className="absolute inset-0 bg-radial-[65%_75%_at_50%_45%] from-snow/14 via-transparent via-55% to-ink/80" />
    <div className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-ink/85 to-transparent" />
    <div className="curtain absolute inset-x-0 top-0 h-20 rounded-b-[50%_55%] shadow-[0_1rem_2rem_rgb(0_0_0/0.6)]" />
    <span className="absolute left-1/2 top-1/2 flex size-24 -translate-1/2 items-center justify-center rounded-full border border-snow/30 bg-ink/55"><Icon name="dice" className="size-11" /></span>
  </div>
);

type State =
  | { step: "idle" | "error" }
  | { step: "done"; outcome: PickOutcome; settings: Settings };

export function Picker({ genres }: { genres: Record<MediaType, Genre[]> }) {
  const { lang, t } = useI18n();
  const saved = useStoredValue(settingsStore, (s) => s);
  // Used when the browser refuses to store settings, so the form works anyway.
  const [local, setLocal] = useState<Settings | null>(null);
  const settings = local ?? saved;
  const [state, setState] = useState<State>({ step: "idle" });
  const [busy, setBusy] = useState(false);
  const seen = useRef<number[]>([]);
  const result = useRef<HTMLDivElement>(null);

  const change = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    // Genre ids differ between movies and series.
    if (patch.type && patch.type !== settings.type && !genres[patch.type].some((g) => g.id === next.genre)) next.genre = null;
    setLocal(settingsStore.set(() => next) ? null : next);
    seen.current = [];
  };

  const pick = async () => {
    setBusy(true);
    const params = new URLSearchParams({ lang, type: settings.type, exclude: seen.current.join(",") });
    if (settings.mood) params.set("mood", settings.mood);
    if (settings.genre) params.set("genre", String(settings.genre));
    if (settings.minRating) params.set("rating", String(settings.minRating));
    if (settings.maxRuntime) params.set("runtime", String(settings.maxRuntime));
    try {
      const response = await fetch(`/api/pick?${params}`);
      if (!response.ok) throw new Error(String(response.status));
      const outcome = (await response.json()) as PickOutcome;
      if (outcome.status === "found") seen.current = [...seen.current, outcome.pick.title.id].slice(-200);
      setState({ step: "done", outcome, settings });
    } catch {
      setState({ step: "error" });
    } finally {
      setBusy(false);
      // The result can be below the form on small screens.
      requestAnimationFrame(() => result.current?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "instant" : "smooth" }));
    }
  };

  const any = { value: "", label: t.common.any };
  const toNumber = (value: string) => (value ? Number(value) : null);
  const outcome = state.step === "done" ? state.outcome : null;
  const found = outcome?.status === "found" ? outcome.pick : null;

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[22rem_1fr] lg:gap-14">
      <form
        className="grid gap-5 rounded-panel bg-card p-5 sm:p-6 sm:max-lg:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          void pick();
        }}
      >
        <fieldset className="sm:max-lg:col-span-2">
          <legend className="mb-1.5 text-sm text-mute">{t.pick.what}</legend>
          <div className="grid grid-cols-2 gap-1 rounded-md bg-ink p-1">
            {(["movie", "tv"] as const).map((type) => (
              <label key={type} className="flex min-h-11 cursor-pointer items-center justify-center rounded-sm font-semibold text-mute transition-colors hover:text-snow has-checked:bg-snow has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-snow">
                <input type="radio" name="type" value={type} checked={settings.type === type} onChange={() => change({ type })} className="sr-only" />
                {type === "movie" ? t.common.movie : t.common.series}
              </label>
            ))}
          </div>
        </fieldset>
        <Select
          label={t.pick.mood}
          value={settings.mood ?? ""}
          onChange={(e) => change({ mood: MOOD_IDS.find((m) => m === e.target.value) ?? null })}
          options={[{ value: "", label: t.pick.anyMood }, ...MOOD_IDS.map((id) => ({ value: id, label: t.moods.names[id][0] }))]}
        />
        <Select label={t.pick.genre} value={settings.genre ?? ""} onChange={(e) => change({ genre: toNumber(e.target.value) })} options={[any, ...genres[settings.type].map((g) => ({ value: String(g.id), label: g.name }))]} />
        <Select label={t.pick.rating} value={settings.minRating ?? ""} onChange={(e) => change({ minRating: toNumber(e.target.value) })} options={[any, ...RATING_OPTIONS.map((n) => ({ value: String(n), label: fmt(t.filters.ratingValue, { n }) }))]} />
        <Select label={t.pick.runtime} value={settings.maxRuntime ?? ""} onChange={(e) => change({ maxRuntime: toNumber(e.target.value) })} options={[{ value: "", label: t.pick.noLimit }, ...RUNTIME_OPTIONS.map((n) => ({ value: String(n), label: formatRuntime(lang, n) }))]} />
        <button type="submit" className={button("primary", "min-h-12 sm:max-lg:col-span-2")} disabled={busy}>{busy && spinner}{busy ? t.pick.picking : t.pick.submit}</button>
      </form>

      <div ref={result} aria-live="polite" aria-busy={busy} className="min-h-80 scroll-mt-24">
        {state.step === "idle" && <ClosedStage />}
        {state.step === "error" && (
          <Notice kind="error" title={t.pick.errorTitle} text={t.errors.text}>
            <button type="button" className={button("primary")} disabled={busy} onClick={pick}>{t.common.retry}</button>
          </Notice>
        )}
        {outcome?.status === "none" && <Notice title={t.pick.emptyTitle} text={t.pick.emptyText} />}
        {outcome?.status === "exhausted" && (
          <Notice title={t.pick.exhaustedTitle} text={t.pick.exhaustedText}>
            <button type="button" className={button("primary")} disabled={busy} onClick={() => { seen.current = []; void pick(); }}>{t.pick.startOver}</button>
          </Notice>
        )}
        {found && state.step === "done" && (
          <article key={found.title.id} className="grid gap-8 sm:grid-cols-[minmax(10rem,17rem)_1fr]">
            <div className="scale-in max-sm:w-44"><Poster path={found.title.poster} title={found.title.title} sizes="(min-width: 640px) 17rem, 11rem" /></div>
            <div>
              <h2 dir="auto" className="type-title text-3xl sm:text-5xl"><TitleReveal text={found.title.title} delay={100} /></h2>
              <div className="rise" style={{ "--d": "260ms" } as CSSProperties}>
              <p className="mt-4 flex flex-wrap items-center gap-x-5 font-semibold">
                <Rating value={found.title.rating} lang={lang} t={t} />
                {found.title.year && <span>{found.title.year}</span>}
                {found.title.runtime && <span>{formatRuntime(lang, found.title.runtime)}</span>}
              </p>
              <p dir="auto" className="mt-4 max-w-[65ch] text-pretty" lang={found.title.overviewIsFallback ? "en" : undefined}>{found.title.overview || t.title.noSynopsis}</p>
              <h3 className="mt-6 font-bold">{t.pick.why}</h3>
              <ul className="mt-1 list-disc space-y-1 ps-5 text-mute">
                {pickReasons(found, state.settings, lang, t).map((line) => <li key={line}>{line}</li>)}
              </ul>
              <div className={`mt-7 ${actionRow}`}>
                <WatchFirst title={found.title} />
                {found.hasTrailer && <Link href={theaterPath(lang, found.title)} className={button("ghost")}><Icon name="play" />{t.actions.trailer}</Link>}
                <SaveButton title={found.title} list="watchlist" look="ghost" />
                <TitleLink href={titlePath(lang, found.title)} className={button("ghost")}>{t.actions.moreDetails}</TitleLink>
                <button type="button" className={button("outline")} disabled={busy} onClick={pick}>{busy && spinner}{busy ? t.pick.picking : t.pick.again}</button>
              </div>
              </div>
            </div>
          </article>
        )}
      </div>
    </div>
  );
}
