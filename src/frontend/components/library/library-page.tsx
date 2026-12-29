"use client";

import Link from "next/link";
import { useState } from "react";
import { TitleCard } from "@/frontend/components/title/title-card";
import { button, chip } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { TabsNav } from "@/frontend/components/ui/tabs-nav";
import { GridSkeleton, posterGrid } from "@/frontend/components/ui/skeleton";
import { useCollapse } from "@/frontend/hooks/use-collapse";
import { useLibraryActions, useSavedList } from "@/frontend/hooks/use-library";
import { useHydrated } from "@/frontend/hooks/use-stored-value";
import { fmt, plural } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { ListName } from "@/shared/lib/library";
import type { MediaType } from "@/shared/types/title";

/** Favorites, Watchlist and Recently viewed. The data never leaves the browser. */
export function LibraryPage({ list }: { list: ListName }) {
  const { lang, t } = useI18n();
  const hydrated = useHydrated();
  const titles = useSavedList(list);
  const actions = useLibraryActions();
  const [confirming, setConfirming] = useState(false);
  const [type, setType] = useState<MediaType | "all">("all");
  const shown = type === "all" ? titles : titles.filter((title) => title.type === type);
  const grid = useCollapse<HTMLUListElement>(shown.map((title) => `${title.type}-${title.id}`).join());
  const text = {
    favorites: { title: t.nav.favorites, intro: t.library.favoritesIntro, empty: t.library.emptyFavorites, clear: t.library.clear },
    watchlist: { title: t.nav.watchlist, intro: t.library.watchlistIntro, empty: t.library.emptyWatchlist, clear: t.library.clear },
    history: { title: t.nav.history, intro: t.library.historyIntro, empty: t.library.emptyHistory, clear: t.library.clearHistory },
  }[list];

  return (
    <div className="page-x page-width py-12">
      <PageHeading title={text.title} text={`${text.intro} ${t.library.stored}`}>
        <TabsNav
          label={t.footer.library}
          items={[["watchlist", "/my-list"], ["favorites", "/favorites"], ["history", "/history"]].map(([name, path]) => ({ href: `/${lang}${path}`, text: t.nav[name as ListName], current: name === list }))}
        />
      </PageHeading>
      {!hydrated ? (
        <GridSkeleton label={t.common.loading} />
      ) : titles.length ? (
        <>
        <div role="group" aria-label={t.discover.typeLabel} className="mb-7 flex flex-wrap items-center gap-2">
          {(["all", "movie", "tv"] as const).map((value) => (
            <button key={value} type="button" aria-pressed={value === type} onClick={() => setType(value)} className={chip}>
              {{ all: t.common.all, movie: t.common.movies, tv: t.common.tv }[value]}
            </button>
          ))}
          <p role="status" className="ms-2 text-mute">{plural(lang, shown.length, t.library.count)}</p>
          <div className="ms-auto max-sm:ms-0 max-sm:mt-2 max-sm:w-full">
            {confirming ? (
              <div role="group" aria-label={text.clear} className="flex flex-wrap items-center gap-3">
                <p className="font-semibold max-sm:w-full">{fmt(t.library.confirmClear, { n: titles.length })}</p>
                <button type="button" className={button("primary")} onClick={() => { actions.clear(list); setConfirming(false); }}>{t.library.confirm}</button>
                <button type="button" autoFocus className={button("ghost")} onClick={() => setConfirming(false)}>{t.library.cancel}</button>
              </div>
            ) : (
              <button type="button" className={button("outline")} onClick={() => setConfirming(true)}>{text.clear}</button>
            )}
          </div>
        </div>
        <div className="relative">
        <ul ref={grid} className={posterGrid}>
          {shown.map((title) => (
            <li key={`${title.type}-${title.id}`} data-key={`${title.type}-${title.id}`}><TitleCard title={title} removeFrom={list} headingLevel={2} /></li>
          ))}
        </ul>
        </div>
        </>
      ) : (
        <Notice title={text.empty[0]} text={text.empty[1]}>
          <Link href={`/${lang}/trending`} className={button("primary")}>{t.library.browse}</Link>
        </Notice>
      )}
    </div>
  );
}
