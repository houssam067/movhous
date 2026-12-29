"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { button, chip } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { fmt, formatRating } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";
import { titlePath } from "@/shared/lib/paths";

const VISIBLE = 8;

/** Other titles beside the player. */
export function SideTitles({ all, related }: { all: CardTitle[]; related: CardTitle[] }) {
  const { lang, t } = useI18n();
  const id = useId();
  const [view, setView] = useState<"all" | "related" | "newest">("all");
  const [more, setMore] = useState(false);
  const list = view === "related" ? related : view === "newest" ? [...all].sort((a, b) => (b.year ?? 0) - (a.year ?? 0)) : all;
  const views = [["all", t.common.all], ...(related.length ? [["related", t.film.related]] : []), ["newest", t.film.newest]] as [typeof view, string][];

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="sr-only">{t.film.otherTitles}</h2>
      <div role="group" aria-label={t.film.otherTitles} className="flex flex-wrap gap-2">
        {views.map(([key, text]) => (
          <button key={key} type="button" className={`${chip} rounded-md! border-transparent bg-raise`} aria-pressed={view === key} onClick={() => { setView(key); setMore(false); }}>{text}</button>
        ))}
      </div>
      <ul className="mt-5 grid gap-3 sm:max-[1099px]:grid-cols-2">
        {(more ? list : list.slice(0, VISIBLE)).map((title) => (
          <li key={`${title.type}-${title.id}`}>
            <Link href={titlePath(lang, title)} className="zoom group grid grid-cols-[minmax(0,11fr)_minmax(0,9fr)] gap-3 rounded-panel">
              <span className="relative block aspect-video overflow-hidden rounded-panel bg-raise">
                <TmdbImage kind="backdrop" path={title.backdrop ?? null} alt="" sizes="(min-width: 1100px) 16rem, 55vw" fallback={<span className="curtain absolute inset-0" />} />
              </span>
              <span className="min-w-0 py-1">
                <span dir="auto" className="line-clamp-2 font-bold leading-snug group-hover:underline">{title.title}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-mute">
                  {title.rating !== null && (
                    <span className="inline-flex items-center gap-1">
                      <Icon name="star" className="size-4" />
                      <span aria-hidden="true">{formatRating(lang, title.rating)}</span>
                      <span className="sr-only">{fmt(t.common.rated, { rating: formatRating(lang, title.rating) })}</span>
                    </span>
                  )}
                  {title.year && <span>{title.year}</span>}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!more && list.length > VISIBLE && <button type="button" className={button("ghost", "mt-4 w-full")} onClick={() => setMore(true)}>{t.common.viewAll}</button>}
    </section>
  );
}
