import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MoodTile } from "@/frontend/components/discover/mood-tile";
import { Swap } from "@/frontend/components/motion/scene";
import { TitleGrid } from "@/frontend/components/title/title-grid";
import { Icon } from "@/frontend/components/ui/icons";
import { Notice } from "@/frontend/components/ui/notice";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { Pagination } from "@/frontend/components/ui/pagination";
import { Rail } from "@/frontend/components/ui/rail";
import { TabsNav } from "@/frontend/components/ui/tabs-nav";
import { isMood, MOOD_IDS, MOODS } from "@/shared/config/moods";
import { pageI18n } from "@/frontend/lib/page";
import { toCard } from "@/shared/lib/card";
import { first, pageParam } from "@/shared/lib/filters";
import { load } from "@/frontend/lib/load";
import { pageMetadata } from "@/shared/lib/metadata";
import { describeMood } from "@/frontend/lib/mood-criteria";
import { withQuery } from "@/frontend/lib/url";
import { discoverRaw, getGenres, moodParams, resolveKeywords } from "@/backend/tmdb/lists";
import { getMoodPhotos } from "@/backend/tmdb/moods";

type Props = PageProps<"/[lang]/moods/[mood]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lang, t }, { mood }] = await Promise.all([pageI18n(params), params]);
  if (!isMood(mood)) return {};
  const [name, text] = t.moods.names[mood];
  return pageMetadata({ lang, path: `/moods/${mood}`, title: name, description: text });
}

export default async function MoodPage({ params, searchParams }: Props) {
  const [{ lang, t }, { mood }, query] = await Promise.all([pageI18n(params), params, searchParams]);
  if (!isMood(mood)) notFound();
  const type = first(query.type) === "tv" ? "tv" : "movie";
  const page = pageParam(query.page);
  const recipe = MOODS[mood][type];
  const photos = await getMoodPhotos();
  const loaded = await load(t, async () => {
    const [keywords, genres] = await Promise.all([resolveKeywords(recipe.keywords), getGenres(lang, type)]);
    const titles = await discoverRaw(lang, type, moodParams(recipe, keywords.map((k) => k.id)), page);
    return { titles, criteria: describeMood(recipe, genres, keywords.map((k) => k.name), lang, t) };
  });
  if (!loaded.ok) return loaded.notice;
  const { titles, criteria } = loaded.data;
  const [name, text] = t.moods.names[mood];
  const path = `/${lang}/moods/${mood}`;

  return (
    <div className="pb-12">
      <div className="page-x page-width pt-12">
        <Swap name="mood" id={mood}><div><PageHeading title={name} text={text}>
          <TabsNav
            label={t.discover.typeLabel}
            items={[{ href: path, text: t.common.movies, current: type === "movie" }, { href: withQuery(path, { type: "tv" }), text: t.common.tv, current: type === "tv" }]}
          />
        </PageHeading></div></Swap>
        <Swap name="mood-titles" id={`${mood} ${type} ${page}`}><div>
        <details className="group mb-10 rounded-panel bg-card px-6 py-3 transition-colors hover:bg-raise open:bg-card">
          <summary className="flex min-h-11 list-none items-center gap-2 font-semibold">
            <Icon name="right" className="size-4 transition-transform group-open:rotate-90" />
            {t.moods.how}
          </summary>
          <ul className="list-disc space-y-1 pb-3 ps-5 text-mute">
            {criteria.map((line) => <li key={line}>{line}</li>)}
          </ul>
          <p className="pb-3 text-mute">{t.moods.sortedBy}</p>
        </details>
        {titles.results.length ? <TitleGrid titles={titles.results.map(toCard)} headingLevel={2} /> : <Notice title={t.moods.emptyTitle} text={t.moods.emptyText} />}
        <Pagination page={page} totalPages={titles.totalPages} lang={lang} t={t} href={(p) => withQuery(path, { type: type === "tv" ? "tv" : null, page: p })} />
        </div></Swap>
      </div>
      <div className="mt-20">
        <Rail title={t.home.moodAll}>
          {MOOD_IDS.map((id) => (
            <li key={id} className="w-44 shrink-0 snap-start sm:w-56">
              <MoodTile photo={photos[id]} name={t.moods.names[id][0]} href={withQuery(`/${lang}/moods/${id}`, { type: type === "tv" ? "tv" : null })} current={id === mood} />
            </li>
          ))}
        </Rail>
      </div>
    </div>
  );
}
