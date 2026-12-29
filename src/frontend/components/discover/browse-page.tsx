import { RankedItem } from "@/frontend/components/home/top-ten";
import { Swap } from "@/frontend/components/motion/scene";
import { Banner } from "@/frontend/components/title/banner";
import { TitleGrid } from "@/frontend/components/title/title-grid";
import { Notice } from "@/frontend/components/ui/notice";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { Pagination } from "@/frontend/components/ui/pagination";
import { Rail } from "@/frontend/components/ui/rail";
import { TabsNav } from "@/frontend/components/ui/tabs-nav";
import { ANIME } from "@/shared/config/genres";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { fmt, plural } from "@/shared/i18n/format";
import { toCard } from "@/shared/lib/card";
import { parseFilters, SORTS, type SearchParams } from "@/shared/lib/filters";
import { load } from "@/frontend/lib/load";
import { withQuery } from "@/frontend/lib/url";
import { discover, getGenres, RATING_SORT_MIN_VOTES } from "@/backend/tmdb/lists";
import { getLead } from "@/backend/tmdb/leads";
import type { MediaType } from "@/shared/types/title";
import { FilterBar } from "./filter-bar";

/** The Movies, TV Series and Anime pages. Anime has series and films, chosen with a tab, and opens with the ten most popular of each. */
export async function BrowsePage({ type, anime = false, query, lang, t }: { type: MediaType; anime?: boolean; query: SearchParams; lang: Locale; t: Dictionary }) {
  const parsed = parseFilters(query);
  const filters = anime ? { ...parsed, language: null } : parsed;
  const { genre, year, minRating, language, maxRuntime, sort } = filters;
  // The opening view leads with a popular title. A filtered view goes straight to its results.
  const plain = !genre && !year && !minRating && !language && !maxRuntime && sort === "popularity" && filters.page === 1;
  const loaded = await load(t, () =>
    Promise.all([
      getGenres(lang, type),
      discover(lang, type, filters, anime),
      // The first ten of the other kind. The page works without them.
      anime && plain ? discover(lang, type === "tv" ? "movie" : "tv", filters, true).then(({ results }) => results, () => []) : [],
    ]),
  );
  if (!loaded.ok) return loaded.notice;
  const [allGenres, list, others] = loaded.data;
  // Every anime is animation, so that choice would change nothing.
  const genres = anime ? allGenres.filter((g) => g.id !== ANIME.genre) : allGenres;
  const path = `/${lang}/${anime ? "anime" : type === "movie" ? "movies" : "tv"}`;
  const typeParam = anime && type === "movie" ? "movie" : null;
  const texts = anime
    ? { title: t.nav.anime, intro: t.discover.animeIntro, lead: type === "movie" ? t.discover.leadAnimeMovie : t.discover.leadAnimeTv }
    : type === "movie"
      ? { title: t.nav.movies, intro: t.discover.moviesIntro, lead: t.discover.leadMovie }
      : { title: t.nav.tv, intro: t.discover.tvIntro, lead: t.discover.leadTv };
  const top = anime && plain ? (["tv", "movie"] as const).map((kind) => ({ kind, titles: (kind === type ? list.results : others).slice(0, 10) })).filter(({ titles }) => titles.length === 10) : [];
  const lead = plain ? await getLead(lang, type, anime, list.results) : undefined;

  return (
    <>
    {lead && <Banner top title={lead} reason={lead === list.results[0] ? texts.lead : t.discover.leadOther} lang={lang} t={t} />}
    <div className={`page-x page-width ${lead ? "pt-6" : "pt-12"}`}>
      <PageHeading title={texts.title} text={texts.intro} />
    </div>
    {top.length > 0 && (
      <div className="mb-10 space-y-9 lg:space-y-11">
        {top.map(({ kind, titles }) => (
          <Rail key={kind} title={t.top10.anime[kind]} text={t.top10.animeNote} ordered>
            {titles.map((title, i) => <RankedItem key={title.id} title={toCard(title)} rank={i + 1} />)}
          </Rail>
        ))}
      </div>
    )}
    <div className="page-x page-width pb-12">
      {anime && (
        <div className="mb-6">
          <TabsNav
            label={t.discover.typeLabel}
            items={[{ href: path, text: t.common.tv, current: type === "tv" }, { href: withQuery(path, { type: "movie" }), text: t.common.movies, current: type === "movie" }]}
          />
        </div>
      )}
      <FilterBar filters={filters} genres={genres} sorts={SORTS} keep={{ type: typeParam }} withLanguage={!anime} />
      <p role="status" className="mb-5 text-mute">
        {plural(lang, list.totalResults, t.common.results)}
        {sort === "rating" && <span className="mt-1 block text-sm">{fmt(t.filters.ratingNote, { n: RATING_SORT_MIN_VOTES })}</span>}
      </p>
      <Swap name={anime ? "anime" : type} id={JSON.stringify({ ...filters, type })}>
      <div>
      {list.results.length ? (
        <TitleGrid titles={list.results.map(toCard)} headingLevel={2} />
      ) : (
        <Notice title={t.filters.emptyTitle} text={t.filters.emptyText} />
      )}
      </div>
      </Swap>
      <Pagination
        page={filters.page}
        totalPages={list.totalPages}
        lang={lang}
        t={t}
        href={(page) => withQuery(path, { type: typeParam, genre, year, rating: minRating, language, runtime: maxRuntime, sort: sort === "popularity" ? null : sort, page })}
      />
    </div>
    </>
  );
}
