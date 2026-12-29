import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RailMessage } from "@/frontend/components/home/rail-section";
import { TopTenSection } from "@/frontend/components/home/top-ten-section";
import { Banner } from "@/frontend/components/title/banner";
import { TitleGrid } from "@/frontend/components/title/title-grid";
import { TitleRail } from "@/frontend/components/title/title-rail";
import { chip, sectionTitle } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { RailSkeleton } from "@/frontend/components/ui/skeleton";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { fmt, formatDate, formatEpisode } from "@/shared/i18n/format";
import { pageI18n } from "@/frontend/lib/page";
import { cardEpisode, toCard } from "@/shared/lib/card";
import { load } from "@/frontend/lib/load";
import { pageMetadata } from "@/shared/lib/metadata";
import { isTmdbError } from "@/backend/tmdb/errors";
import { getComingSoon, getLatestEpisodes, getMostAnticipated, getNowPlaying, getPopular, getTopRatedMix, getTrending } from "@/backend/tmdb/lists";
import type { Paged, TitleSummary } from "@/shared/types/title";

type Props = PageProps<"/[lang]/new">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/new", title: t.newPopular.title, description: t.newPopular.intro });
}

interface SectionProps {
  id: "latest-episodes" | "recently-released" | "coming-soon" | "popular-movies" | "popular-tv" | "top-rated" | "most-anticipated";
  /** Used instead of the list's own name. */
  name?: string;
  href: string;
  look: "rail" | "grid" | "banner";
  request: () => Promise<Paged<TitleSummary>>;
  lang: Locale;
  t: Dictionary;
}

/** Two rows of posters on a wide screen. */
const GRID_SIZE = 12;

async function SectionContent({ id, href, look, request, lang, t, name = t.rails[id] }: SectionProps) {
  let titles: TitleSummary[] | null = null;
  try {
    titles = (await request()).results;
  } catch (error) {
    if (!isTmdbError(error)) throw error;
    console.error(`[tmdb] new and popular "${id}": ${error.message}`);
  }
  if (!titles?.length) return <RailMessage name={name} failed={!titles} t={t} />;

  const dated = id === "coming-soon" || id === "most-anticipated";
  const cards = titles.map((title) => ({ ...toCard(title), at: cardEpisode(title), note: title.episode ? formatEpisode(lang, t, title.episode) : dated && title.date ? fmt(t.newPopular.opens, { date: formatDate(lang, title.date) }) : undefined }));
  if (look === "grid") {
    return (
      <section aria-labelledby={`${id}-heading`} className="page-x page-width">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={`${id}-heading`} className={sectionTitle}>{name}</h2>
          <Link href={`/${lang}${href}`} aria-label={fmt(t.common.viewAllOf, { name })} className="group/all -my-2 inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-bold text-mute transition-colors hover:text-snow">
            {t.common.viewAll}<Icon name="right" className="size-4 transition-transform duration-200 group-hover/all:translate-x-1 rtl:group-hover/all:-translate-x-1" />
          </Link>
        </div>
        <TitleGrid titles={cards.slice(0, GRID_SIZE)} />
      </section>
    );
  }
  const lead = look === "banner" ? titles.find((title) => title.backdrop && title.overview) : undefined;
  return (
    <>
      {lead && <div className="mb-8"><Banner title={lead} reason={t.newPopular.anticipated} showDate lang={lang} t={t} /></div>}
      <TitleRail title={name} text={t.railNotes[id]} href={`/${lang}${href}`} titles={cards} />
    </>
  );
}

function Section(props: SectionProps) {
  return (
    <div id={props.id}>
      <Suspense fallback={<RailSkeleton label={props.t.common.loading} />}><SectionContent {...props} /></Suspense>
    </div>
  );
}

export default async function NewPopularPage({ params }: Props) {
  const { lang, t } = await pageI18n(params);
  const trending = await load(t, () => getTrending(lang));
  if (!trending.ok) return trending.notice;
  const lead = trending.data.results.find((title) => title.backdrop && title.overview);
  const shared = { lang, t };
  const jumps = [
    ["trending", t.newPopular.trending], ["latest-episodes", t.rails["latest-episodes"]], ["recently-released", t.rails["recently-released"]], ["coming-soon", t.rails.upcoming],
    ["popular-movies", t.rails["popular-movies"]], ["popular-tv", t.rails["popular-tv"]], ["top-rated", t.rails["top-rated"]], ["most-anticipated", t.rails["most-anticipated"]],
  ];

  return (
    <>
      {lead && <Banner top title={lead} reason={lead === trending.data.results[0] ? t.newPopular.numberOne : t.newPopular.trending} lang={lang} t={t} />}
      <div className={`page-x page-width ${lead ? "pt-6" : "pt-12"}`}>
        <PageHeading title={t.newPopular.title} text={t.newPopular.intro} />
        <nav aria-label={t.newPopular.jump}>
          <ul className="tabs flex gap-2 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:py-1 sm:flex-wrap">
            {jumps.map(([id, name]) => (
              <li key={id}><a href={`#${id}`} className={chip}>{name}</a></li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="mt-10 space-y-12 lg:space-y-14">
        <div id="trending"><TitleRail title={t.newPopular.trending} href={`/${lang}/trending`} titles={trending.data.results.map(toCard)} /></div>
        <TopTenSection type="movie" {...shared} />
        <TopTenSection type="tv" {...shared} />
        <Section id="latest-episodes" href="/collection/latest-episodes" look="rail" request={() => getLatestEpisodes(lang)} {...shared} />
        <Section id="recently-released" href="/collection/recently-released" look="grid" request={() => getNowPlaying(lang)} {...shared} />
        <Section id="coming-soon" name={t.rails.upcoming} href="/collection/coming-soon" look="rail" request={() => getComingSoon(lang)} {...shared} />
        <Section id="popular-movies" href="/collection/popular" look="grid" request={() => getPopular(lang, "movie")} {...shared} />
        <Section id="popular-tv" href="/collection/popular?type=tv" look="grid" request={() => getPopular(lang, "tv")} {...shared} />
        <Section id="top-rated" href="/collection/top-rated" look="rail" request={() => getTopRatedMix(lang)} {...shared} />
        <Section id="most-anticipated" href="/collection/most-anticipated" look="banner" request={() => getMostAnticipated(lang)} {...shared} />
      </div>
    </>
  );
}
