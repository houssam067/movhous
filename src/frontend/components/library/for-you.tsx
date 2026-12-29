"use client";

import Link from "next/link";
import { TitleCard } from "@/frontend/components/title/title-card";
import { button } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { GridSkeleton, posterGrid } from "@/frontend/components/ui/skeleton";
import { Switch } from "@/frontend/components/ui/switch";
import { leaveOut, setSuggestions, useSources, useSuggested, useSuggestionsOn } from "@/frontend/hooks/use-for-you";
import { useHydrated } from "@/frontend/hooks/use-stored-value";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { seedKey } from "@/shared/lib/recommend";
import { showToast } from "@/frontend/lib/toast";

const SHOWN = 40;

/** Suggestions from a person's own lists, each with the title that led to it. */
export function ForYou() {
  const { lang, t } = useI18n();
  const hydrated = useHydrated();
  const on = useSuggestionsOn();
  const { sources, known } = useSources();
  const { loading, failed, results } = useSuggested(on ? sources : [], lang);
  const titles = leaveOut(results, known).slice(0, SHOWN);
  const reasonOf = (from: string) => {
    const source = sources.find((s) => seedKey(s.title) === from);
    return source && fmt(t.forYou[source.kind], { title: source.title.title });
  };
  const browse = <Link href={`/${lang}/trending`} className={button("primary")}>{t.library.browse}</Link>;

  return (
    <div className="page-x page-width py-12">
      <PageHeading title={t.forYou.title} text={t.forYou.intro}>
        <Switch icon="star" label={t.forYou.switch} on={on} onChange={(value) => { if (!setSuggestions(value)) showToast(t.toast.storageFailed); }} />
      </PageHeading>
      {!hydrated || (loading && !titles.length) ? (
        <GridSkeleton label={t.common.loading} />
      ) : !on ? (
        <Notice title={t.forYou.offTitle} text={t.forYou.offText} />
      ) : !sources.length ? (
        <Notice title={t.forYou.emptyTitle} text={t.forYou.emptyText}>{browse}</Notice>
      ) : failed ? (
        <Notice kind="error" title={t.forYou.failedTitle} text={t.forYou.failedText} />
      ) : titles.length ? (
        <ul className={posterGrid}>
          {titles.map((title) => (
            <li key={`${title.type}-${title.id}`}><TitleCard title={title} note={reasonOf(title.from)} headingLevel={2} /></li>
          ))}
        </ul>
      ) : (
        <Notice title={t.forYou.noneTitle} text={t.forYou.noneText}>{browse}</Notice>
      )}
    </div>
  );
}
