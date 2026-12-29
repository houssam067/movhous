"use client";

import { useState } from "react";
import { TitleCard } from "@/frontend/components/title/title-card";
import { Rail } from "@/frontend/components/ui/rail";
import { rankedItem, rankedPoster } from "@/frontend/components/ui/skeleton";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";
import type { MediaType } from "@/shared/types/title";

export type Period = "day" | "week";

/** One place in a ranked row: a large number with the poster over it. */
export function RankedItem({ title, rank }: { title: CardTitle; rank: number }) {
  const { t } = useI18n();
  return (
    <li className={`relative flex shrink-0 snap-start items-end ${rankedItem(rank - 1)}`}>
      <span className="sr-only">{fmt(t.top10.rank, { n: rank })}</span>
      <span aria-hidden="true" className="rank-number absolute -start-1 bottom-1 select-none text-[11rem] sm:text-[14rem] lg:text-[17.5rem]">{rank}</span>
      <div className={`rank-poster relative ${rankedPoster}`}><TitleCard title={title} plain /></div>
    </li>
  );
}

/** The first ten of a TMDB trending list, with the period and the source of the order spelled out. */
export function TopTen({ type, lists }: { type: MediaType; lists: Record<Period, CardTitle[]> }) {
  const { lang, t } = useI18n();
  const [period, setPeriod] = useState<Period>("week");

  return (
    <Rail
      title={t.top10[type][period]}
      text={t.top10.note[period]}
      href={`/${lang}/trending?type=${type}${period === "day" ? "&window=day" : ""}`}
      ordered
      action={
        <div role="group" aria-label={t.discover.window} className="flex shrink-0 rounded-md bg-card p-1">
          {(["week", "day"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === period}
              onClick={() => setPeriod(value)}
              className="min-h-9 pointer-coarse:min-h-11 rounded-sm px-3 text-sm font-bold text-mute transition-colors hover:text-snow aria-pressed:bg-snow aria-pressed:text-ink"
            >
              {value === "day" ? t.discover.today : t.discover.week}
            </button>
          ))}
        </div>
      }
    >
      {lists[period].map((title, i) => <RankedItem key={`${period}-${title.id}`} title={title} rank={i + 1} />)}
    </Rail>
  );
}
