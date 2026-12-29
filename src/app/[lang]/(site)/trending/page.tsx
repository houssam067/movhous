import type { Metadata } from "next";
import { Swap } from "@/frontend/components/motion/scene";
import { TitleGrid } from "@/frontend/components/title/title-grid";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { Pagination } from "@/frontend/components/ui/pagination";
import { TabsNav } from "@/frontend/components/ui/tabs-nav";
import { pageI18n } from "@/frontend/lib/page";
import { toCard } from "@/shared/lib/card";
import { first, pageParam } from "@/shared/lib/filters";
import { load } from "@/frontend/lib/load";
import { pageMetadata } from "@/shared/lib/metadata";
import { isMediaType } from "@/shared/lib/paths";
import { withQuery } from "@/frontend/lib/url";
import { getTrending } from "@/backend/tmdb/lists";

type Props = PageProps<"/[lang]/trending">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/trending", title: t.nav.trending, description: t.discover.trendingIntro });
}

export default async function TrendingPage({ params, searchParams }: Props) {
  const [{ lang, t }, query] = await Promise.all([pageI18n(params), searchParams]);
  const requested = first(query.type);
  const type = isMediaType(requested) ? requested : "all";
  const window = first(query.window) === "day" ? "day" : "week";
  const page = pageParam(query.page);
  const loaded = await load(t, () => getTrending(lang, type, window, page));
  if (!loaded.ok) return loaded.notice;
  const href = (next: { type?: string; window?: string; page?: number }) => {
    const v = { type, window, ...next };
    return withQuery(`/${lang}/trending`, { type: v.type === "all" ? null : v.type, window: v.window === "week" ? null : v.window, page: v.page });
  };

  return (
    <div className="page-x page-width py-12">
      <PageHeading title={t.nav.trending} text={t.discover.trendingIntro}>
        <div className="flex flex-wrap gap-3">
          <TabsNav label={t.discover.typeLabel} items={(["all", "movie", "tv"] as const).map((v) => ({ href: href({ type: v }), text: { all: t.common.all, movie: t.common.movies, tv: t.common.tv }[v], current: v === type }))} />
          <TabsNav label={t.discover.window} items={(["day", "week"] as const).map((v) => ({ href: href({ window: v }), text: v === "day" ? t.discover.today : t.discover.week, current: v === window }))} />
        </div>
      </PageHeading>
      <Swap name="trending" id={`${type} ${window} ${page}`}><div><TitleGrid titles={loaded.data.results.map(toCard)} headingLevel={2} /></div></Swap>
      <Pagination page={page} totalPages={loaded.data.totalPages} lang={lang} t={t} href={(p) => href({ page: p })} />
    </div>
  );
}
