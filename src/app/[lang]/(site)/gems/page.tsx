import type { Metadata } from "next";
import Link from "next/link";
import { Swap } from "@/frontend/components/motion/scene";
import { TitleGrid } from "@/frontend/components/title/title-grid";
import { chip } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { Pagination } from "@/frontend/components/ui/pagination";
import { TabsNav } from "@/frontend/components/ui/tabs-nav";
import { GemsControls } from "@/frontend/components/discover/gems-controls";
import { GEM_OPTIONS, gemsCriteria, readGemsCriteria } from "@/shared/config/gems";
import { fmt, formatNumber, formatRating } from "@/shared/i18n/format";
import { pageI18n } from "@/frontend/lib/page";
import { toCard } from "@/shared/lib/card";
import { first, intParam, pageParam } from "@/shared/lib/filters";
import { load } from "@/frontend/lib/load";
import { pageMetadata } from "@/shared/lib/metadata";
import { withQuery } from "@/frontend/lib/url";
import { getGems, getGenres } from "@/backend/tmdb/lists";

type Props = PageProps<"/[lang]/gems">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/gems", title: t.gems.title, description: t.gems.intro });
}

export default async function GemsPage({ params, searchParams }: Props) {
  const [{ lang, t }, query] = await Promise.all([pageI18n(params), searchParams]);
  const type = first(query.type) === "tv" ? "tv" : "movie";
  const genre = intParam(query.genre, 1, 99_999);
  const page = pageParam(query.page);
  const defaults = gemsCriteria(type);
  const c = readGemsCriteria(query, defaults);
  const loaded = await load(t, () => Promise.all([getGems(lang, type, { genre, page, criteria: c }), getGenres(lang, type)]));
  if (!loaded.ok) return loaded.notice;
  const [gems, genres] = loaded.data;
  const path = `/${lang}/gems`;
  const typeParam = type === "tv" ? "tv" : null;
  // Only what differs from the defaults goes into the address.
  const own = Object.fromEntries((Object.keys(GEM_OPTIONS) as (keyof typeof c)[]).filter((key) => c[key] !== defaults[key]).map((key) => [GEM_OPTIONS[key].param, c[key]]));

  return (
    <div className="page-x page-width py-12">
      <PageHeading title={t.gems.title} text={t.gems.intro}>
        <TabsNav label={t.discover.typeLabel} items={[{ href: path, text: t.common.movies, current: type === "movie" }, { href: withQuery(path, { type: "tv" }), text: t.common.tv, current: type === "tv" }]} />
      </PageHeading>
      <section aria-labelledby="criteria" className="mb-8 rounded-panel bg-card p-6">
        <h2 id="criteria" className="font-bold">{t.gems.criteriaTitle}</h2>
        <p className="mt-1">{fmt(t.gems.criteria, { rating: formatRating(lang, c.minRating), min: formatNumber(lang, c.minVotes), max: formatNumber(lang, c.maxVotes), popularity: formatNumber(lang, c.maxPopularity) })}</p>
        <p className="mt-1 text-mute">{t.gems.note}</p>
        <GemsControls criteria={c} defaults={defaults} keep={{ type: typeParam, genre: genre ? String(genre) : null }} />
      </section>
      <nav aria-label={t.filters.genre} className="mb-10">
        <ul className="flex flex-wrap gap-2">
          <li><Link scroll={false} href={withQuery(path, { type: typeParam, ...own })} aria-current={genre ? undefined : "page"} className={chip}>{t.common.all}</Link></li>
          {genres.map((g) => (
            <li key={g.id}><Link scroll={false} href={withQuery(path, { type: typeParam, genre: g.id, ...own })} aria-current={g.id === genre ? "page" : undefined} className={chip}>{g.name}</Link></li>
          ))}
        </ul>
      </nav>
      <Swap name="gems" id={JSON.stringify([type, genre, page, own])}><div>
      {gems.results.length ? <TitleGrid titles={gems.results.map(toCard)} headingLevel={2} /> : <Notice title={t.gems.emptyTitle} text={t.gems.emptyText} />}
      </div></Swap>
      <Pagination page={page} totalPages={gems.totalPages} lang={lang} t={t} href={(p) => withQuery(path, { type: typeParam, genre, ...own, page: p })} />
    </div>
  );
}
