import type { Metadata } from "next";
import { FilterBar } from "@/frontend/components/discover/filter-bar";
import { Swap } from "@/frontend/components/motion/scene";
import { PersonCard } from "@/frontend/components/search/person-card";
import { SearchForm } from "@/frontend/components/search/search-form";
import { TitleCard } from "@/frontend/components/title/title-card";
import { Notice } from "@/frontend/components/ui/notice";
import { Pagination } from "@/frontend/components/ui/pagination";
import { posterGrid } from "@/frontend/components/ui/skeleton";
import { TabsNav } from "@/frontend/components/ui/tabs-nav";
import { fmt, plural } from "@/shared/i18n/format";
import { pageI18n } from "@/frontend/lib/page";
import { toCard } from "@/shared/lib/card";
import { first, pageParam, parseSearchFilters, SEARCH_SORTS } from "@/shared/lib/filters";
import { load } from "@/frontend/lib/load";
import { pageMetadata } from "@/shared/lib/metadata";
import { withQuery } from "@/frontend/lib/url";
import { getGenres } from "@/backend/tmdb/lists";
import { cleanQuery, search, SEARCH_TYPES, type SearchType } from "@/backend/tmdb/search";

type Props = PageProps<"/[lang]/search">;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ lang, t }, query] = await Promise.all([pageI18n(params), searchParams]);
  const q = cleanQuery(first(query.q));
  return pageMetadata({ lang, path: "/search", title: q ? fmt(t.search.resultsFor, { query: q }) : t.search.title, index: !q });
}

export default async function SearchPage({ params, searchParams }: Props) {
  const [{ lang, t }, raw] = await Promise.all([pageI18n(params), searchParams]);
  const q = cleanQuery(first(raw.q));
  const type: SearchType = SEARCH_TYPES.find((s) => s === first(raw.type)) ?? "all";
  const people = type === "actor" || type === "director";
  const filters = parseSearchFilters(raw);
  const page = pageParam(raw.page);
  const path = `/${lang}/search`;
  const labels: Record<SearchType, string> = { all: t.common.all, movie: t.common.movies, tv: t.common.tv, actor: t.search.actors, director: t.search.directors };
  const typeParam = type === "all" ? null : type;

  const loaded = q
    ? await load(t, () => Promise.all([search(lang, q, type, { page, filters: people ? undefined : filters }), ...(people ? [] : [getGenres(lang, "movie"), getGenres(lang, "tv")])]))
    : null;
  const answer = loaded?.ok ? loaded.data[0] : null;
  const [, movieGenres = [], tvGenres = []] = loaded?.ok ? loaded.data : [];
  // Films and series share some genres, which are then listed once.
  const genres = type === "movie" ? movieGenres : type === "tv" ? tvGenres : [...new Map([...movieGenres, ...tvGenres].map((g) => [g.id, g])).values()].sort((a, b) => a.name.localeCompare(b.name, lang));
  const { genre, year, minRating, language, sort } = filters;
  const filtered = !people && Boolean(genre || year || minRating || language);

  return (
    <div className="page-x page-width py-12">
      <h1 className="type-title mb-7 text-4xl text-balance sm:text-5xl lg:text-6xl">{q ? fmt(t.search.resultsFor, { query: q }) : t.search.title}</h1>
      <SearchForm query={q} type={type} />
      {!q && <Notice title={t.search.startTitle} text={t.search.startText} />}
      {q && (
        <div className="mb-6 mt-7">
          <TabsNav label={t.search.typeLabel} items={SEARCH_TYPES.map((s) => ({ href: withQuery(path, { q, type: s === "all" ? null : s }), text: labels[s], current: s === type }))} />
        </div>
      )}
      {answer && !people && <FilterBar filters={filters} genres={genres} sorts={SEARCH_SORTS} keep={{ q, type: typeParam }} />}
      {answer && (
        <p role="status" className="mb-5 text-mute">
          {plural(lang, answer.totalResults, t.common.results)}
          {answer.scanned && <span className="mt-1 block max-w-3xl text-sm">{fmt(people ? t.search.scannedPeople : t.search.scanned, { n: answer.scanned })}</span>}
        </p>
      )}
      {loaded && !loaded.ok && loaded.notice}
      {answer && !answer.results.length && <Notice title={filtered ? t.filters.emptyTitle : fmt(t.search.emptyTitle, { query: q })} text={filtered ? t.filters.emptyText : t.search.emptyText} />}
      {answer && answer.results.length > 0 && (
        <>
          <Swap name="search" id={JSON.stringify([q, type, filters, page])}>
          <ul className={posterGrid}>
            {answer.results.map((result) => (
              <li key={`${result.type}-${result.id}`}>
                {result.type === "person" ? <PersonCard person={result} lang={lang} t={t} /> : <TitleCard title={toCard(result)} headingLevel={2} />}
              </li>
            ))}
          </ul>
          </Swap>
          <Pagination page={page} totalPages={answer.totalPages} lang={lang} t={t} href={(p) => withQuery(path, { q, type: typeParam, genre, year, rating: minRating, language, sort: sort === "relevance" ? null : sort, page: p })} />
        </>
      )}
    </div>
  );
}
