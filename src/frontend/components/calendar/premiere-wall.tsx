"use client";

import { useState } from "react";
import { TitleCard } from "@/frontend/components/title/title-card";
import { button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { calendarGrid, calendarPosters } from "@/frontend/components/ui/skeleton";
import { Switch } from "@/frontend/components/ui/switch";
import { useSavedList } from "@/frontend/hooks/use-library";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";
import type { EpisodeRef } from "@/shared/lib/playback";

export interface WallDay {
  day: string;
  weekday: string;
  /** "Dec 27" */
  date: string;
  /** "Sunday, December 27", for screen readers. */
  full: string;
  today: boolean;
  /** null when this day could not be loaded. */
  entries: { title: CardTitle; note: string; at?: EpisodeRef }[] | null;
}

const keyOf = (title: { type: string; id: number }) => `${title.type}-${title.id}`;

function Day({ day, saved, onlyMine, firstShown }: { day: WallDay; saved: ReadonlySet<string>; onlyMine: boolean; firstShown: number }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const mine = day.entries?.filter(({ title }) => saved.has(keyOf(title))) ?? [];
  const entries = onlyMine ? mine : [...mine, ...(day.entries?.filter(({ title }) => !saved.has(keyOf(title))) ?? [])];
  const shown = all ? entries : entries.slice(0, firstShown);
  const id = `day-${day.day}`;

  return (
    <section id={id} aria-labelledby={`${id}-name`} className="min-w-0">
      <h2 id={`${id}-name`} aria-current={day.today ? "date" : undefined} className={`relative mb-4 border-t-3 pt-3 ${day.today ? "border-accent" : "border-line"}`}>
        <span className="sr-only">{day.full}{day.today && `${t.common.comma}${t.calendar.today}`}</span>
        {day.today && <span aria-hidden="true" className="absolute bottom-full end-0 rounded-t-md bg-accent px-2 text-xs font-bold text-white leading-6">{t.calendar.today}</span>}
        <span aria-hidden="true" className="flex items-baseline justify-between gap-x-2 whitespace-nowrap lg:max-xl:text-sm">
          <span className="type-title text-xl lg:max-xl:text-base">{day.weekday}</span>
          <span className={day.today ? "font-bold" : "text-mute"}>{day.date}</span>
        </span>
      </h2>
      {shown.length > 0 ? (
        <ul className={calendarPosters}>
          {shown.map(({ title, note, at }) => {
            const listed = saved.has(keyOf(title));
            return (
              <li key={keyOf(title)} className={listed ? "[&_.card-art]:ring-3 [&_.card-art]:ring-accent [&_.card-art]:ring-offset-3 [&_.card-art]:ring-offset-ink" : ""}>
                <TitleCard title={title} note={note} at={at} brief />
                {listed && <p className="mt-1 flex items-center gap-1 text-sm font-bold"><Icon name="check" className="size-4 shrink-0 text-accent" />{t.calendar.inMyList}</p>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-mute">{!day.entries ? t.calendar.dayFailed : onlyMine ? t.calendar.noneMine : t.calendar.none}</p>
      )}
      {entries.length > firstShown && (
        <button type="button" className={button("ghost", "mt-5 w-full px-3 text-sm")} aria-expanded={all} aria-label={`${all ? t.calendar.showLess : fmt(t.calendar.showAll, { n: entries.length })}, ${day.full}`} onClick={() => setAll(!all)}>
          {all ? t.calendar.showLess : fmt(t.calendar.showAll, { n: entries.length })}
        </button>
      )}
    </section>
  );
}

/** One week of posters. My List is read here, in the browser, and is not sent anywhere. */
/** The name of a link has to begin with what is seen on it: "Fri 1, Friday, January 1". In Arabic the full date does so already. */
function jumpLabel({ weekday, day, full }: { weekday: string; day: string; full: string }): string {
  const seen = `${weekday} ${Number(day.slice(8))}`;
  const spoken = full.replace("،", "");
  return spoken.startsWith(seen) ? spoken : `${seen}, ${full}`;
}

export function PremiereWall({ days, firstShown }: { days: WallDay[]; firstShown: number }) {
  const { t } = useI18n();
  const [onlyMine, setOnlyMine] = useState(false);
  const saved = new Set(useSavedList("watchlist").map(keyOf));

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center gap-4">
        <Switch icon="bookmark" label={t.calendar.onlyMine} on={onlyMine} onChange={setOnlyMine} />
        <nav aria-label={t.calendar.jump} className="w-full min-w-0 lg:hidden">
          <ul className="tabs flex overflow-x-auto rounded-lg bg-card p-1">
            {days.map((d) => (
              <li key={d.day} className="min-w-11 flex-1">
                <a href={`#day-${d.day}`} aria-label={jumpLabel(d)} className={`flex min-h-12 flex-col items-center justify-center rounded-md text-sm font-semibold leading-tight rtl:text-xs focus-visible:-outline-offset-3 ${d.today ? "text-snow shadow-[inset_0_-3px_var(--color-accent)]" : "text-mute"}`}>
                  <span>{d.weekday}</span>{" "}<span>{Number(d.day.slice(8))}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className={calendarGrid}>
        {days.map((d) => <Day key={d.day} day={d} saved={saved} onlyMine={onlyMine} firstShown={firstShown} />)}
      </div>
    </>
  );
}
