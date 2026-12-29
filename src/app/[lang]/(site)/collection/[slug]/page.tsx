import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TitleGrid } from "@/frontend/components/title/title-grid";
import { Notice } from "@/frontend/components/ui/notice";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { Pagination } from "@/frontend/components/ui/pagination";
import { TabsNav } from "@/frontend/components/ui/tabs-nav";
import { isCollection, MIXED_COLLECTIONS, type CollectionSlug } from "@/shared/config/collections";
import { MOVIE_GENRE } from "@/shared/config/genres";
import type { Locale } from "@/shared/i18n/config";
import { formatDate, formatEpisode } from "@/shared/i18n/format";
import { pageI18n } from "@/frontend/lib/page";
import { cardEpisode, toCard } from "@/shared/lib/card";
import { first, pageParam } from "@/shared/lib/filters";
import { load } from "@/frontend/lib/load";
import { pageMetadata } from "@/shared/lib/metadata";
import { withQuery } from "@/frontend/lib/url";
import { getAwardWinners, getByGenre, getComingSoon, getLatestEpisodes, getMostAnticipated, getNowPlaying, getPopular, getTopRated, getUpcoming } from "@/backend/tmdb/lists";
import type { MediaType, Paged, TitleSummary } from "@/shared/types/title";

type Props = PageProps<"/[lang]/collection/[slug]">;

const COLLECTIONS: Record<CollectionSlug, (lang: Locale, page: number, type: MediaType) => Promise<Paged<TitleSummary>>> = {
  "popular": (lang, page, type) => getPopular(lang, type, page),
  "top-rated": (lang, page, type) => getTopRated(lang, type, page),
  "latest-episodes": getLatestEpisodes,
  "recently-released": getNowPlaying,
  "upcoming": getUpcoming,
  "coming-soon": getComingSoon,
  "most-anticipated": getMostAnticipated,
  "award-winning": getAwardWinners,
  "action-adventure": (lang, page) => getByGenre(lang, "movie", `${MOVIE_GENRE.action}|${MOVIE_GENRE.adventure}`, page),
  "sci-fi-fantasy": (lang, page) => getByGenre(lang, "movie", `${MOVIE_GENRE.scienceFiction}|${MOVIE_GENRE.fantasy}`, page),
};
/** These lists are about dates, so their cards show the date. */
const DATED: readonly CollectionSlug[] = ["upcoming", "coming-soon", "most-anticipated"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lang, t }, { slug }] = await Promise.all([pageI18n(params), params]);
  if (!isCollection(slug)) return {};
  return pageMetadata({ lang, path: `/collection/${slug}`, title: t.rails[slug], description: t.discover.collections[slug] });
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const [{ lang, t }, { slug }, query] = await Promise.all([pageI18n(params), params, searchParams]);
  if (!isCollection(slug)) notFound();
  const type: MediaType = MIXED_COLLECTIONS.includes(slug) && first(query.type) === "tv" ? "tv" : "movie";
  const page = pageParam(query.page);
  const loaded = await load(t, () => COLLECTIONS[slug](lang, page, type));
  if (!loaded.ok) return loaded.notice;
  const path = `/${lang}/collection/${slug}`;
  const typeParam = type === "tv" ? "tv" : null;

  return (
    <div className="page-x page-width py-12">
      <PageHeading title={t.rails[slug]} text={t.discover.collections[slug]}>
        {MIXED_COLLECTIONS.includes(slug) && (
          <TabsNav
            label={t.discover.typeLabel}
            items={[{ href: path, text: t.common.movies, current: type === "movie" }, { href: withQuery(path, { type: "tv" }), text: t.common.tv, current: type === "tv" }]}
          />
        )}
      </PageHeading>
      {loaded.data.results.length ? <TitleGrid titles={loaded.data.results.map((title) => ({ ...toCard(title), at: cardEpisode(title), note: title.episode ? formatEpisode(lang, t, title.episode) : DATED.includes(slug) && title.date ? formatDate(lang, title.date) : undefined }))} headingLevel={2} /> : <Notice title={t.rails.empty} text={t.errors.text} />}
      <Pagination page={page} totalPages={loaded.data.totalPages} lang={lang} t={t} href={(p) => withQuery(path, { type: typeParam, page: p })} />
    </div>
  );
}
