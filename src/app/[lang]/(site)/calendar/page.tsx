import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PremiereWall } from "@/frontend/components/calendar/premiere-wall";
import { button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { CalendarSkeleton } from "@/frontend/components/ui/skeleton";
import { TabsNav } from "@/frontend/components/ui/tabs-nav";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { fmt, formatDay, formatWeek } from "@/shared/i18n/format";
import { pageI18n } from "@/frontend/lib/page";
import { mondayOf, parseWeek, weekLinks } from "@/shared/lib/calendar";
import { toCard } from "@/shared/lib/card";
import { first } from "@/shared/lib/filters";
import { load } from "@/frontend/lib/load";
import { pageMetadata } from "@/shared/lib/metadata";
import { isMediaType } from "@/shared/lib/paths";
import { withQuery } from "@/frontend/lib/url";
import { FIRST_SHOWN, getWeek, type Premiere } from "@/backend/tmdb/calendar";
import { isoDay } from "@/backend/tmdb/lists";
import type { MediaType } from "@/shared/types/title";

type Props = PageProps<"/[lang]/calendar">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/calendar", title: t.calendar.title, description: t.calendar.intro });
}

function noteOf({ title, episode }: Premiere, t: Dictionary): string {
  if (title.type === "movie") return t.calendar.film;
  if (!episode) return t.calendar.newEpisode;
  const name = fmt(t.rails.episode, episode);
  return episode.number === 1 ? `${name} · ${episode.season === 1 ? t.calendar.newSeries : t.calendar.newSeason}` : name;
}

async function Week({ week, today, types, lang, t }: { week: string; today: string; types: MediaType[]; lang: Locale; t: Dictionary }) {
  const loaded = await load(t, () => getWeek(lang, week, types));
  if (!loaded.ok) return loaded.notice;
  const days = loaded.data.map(({ day, premieres }) => ({
    day,
    ...formatDay(lang, day),
    today: day === today,
    entries: premieres?.map((p) => ({ title: toCard(p.title), at: p.episode ? { season: p.episode.season, episode: p.episode.number } : undefined, note: noteOf(p, t) })) ?? null,
  }));
  return <PremiereWall days={days} firstShown={FIRST_SHOWN} />;
}

export default async function CalendarPage({ params, searchParams }: Props) {
  const [{ lang, t }, query] = await Promise.all([pageI18n(params), searchParams]);
  const today = isoDay(0);
  const current = mondayOf(today);
  const week = parseWeek(first(query.week), today);
  const requested = first(query.type);
  const type = isMediaType(requested) ? requested : "all";
  const { previous, next } = weekLinks(week, today);
  const href = (to: { week?: string; type?: string }) => {
    const v = { week, type, ...to };
    return withQuery(`/${lang}/calendar`, { week: v.week === current ? null : v.week, type: v.type === "all" ? null : v.type });
  };

  return (
    <div className="page-x page-width py-12">
      <PageHeading title={t.calendar.title} text={t.calendar.intro}>
        <TabsNav label={t.discover.typeLabel} items={(["all", "movie", "tv"] as const).map((v) => ({ href: href({ type: v }), text: { all: t.common.all, movie: t.common.movies, tv: t.common.tv }[v], current: v === type }))} />
      </PageHeading>
      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-4">
        <p aria-live="polite" className="type-title text-xl sm:text-2xl">{formatWeek(lang, week)}</p>
        <nav aria-label={t.calendar.weeks} className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>a]:flex-auto max-sm:[&>a]:px-2">
          {previous && <Link href={href({ week: previous })} scroll={false} className={button("ghost", "px-4")}><Icon name="left" />{t.calendar.previous}</Link>}
          {week !== current && <Link href={href({ week: current })} scroll={false} className={button("outline", "px-4")}>{t.calendar.current}</Link>}
          {next && <Link href={href({ week: next })} scroll={false} className={button("ghost", "px-4")}>{t.calendar.next}<Icon name="right" /></Link>}
        </nav>
      </div>
      <Suspense key={`${week} ${type}`} fallback={<CalendarSkeleton label={t.common.loading} />}>
        <Week week={week} today={today} types={type === "all" ? ["movie", "tv"] : [type]} lang={lang} t={t} />
      </Suspense>
      <p className="mt-12 max-w-[70ch] text-sm text-mute">{t.calendar.source}</p>
    </div>
  );
}
