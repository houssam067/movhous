import type { Metadata } from "next";
import Link from "next/link";
import { MoodTile } from "@/frontend/components/discover/mood-tile";
import { Recommended } from "@/frontend/components/home/recommended";
import { RailSection } from "@/frontend/components/home/rail-section";
import { chip, sectionTitle } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { gemsCriteria } from "@/shared/config/gems";
import { MOOD_IDS } from "@/shared/config/moods";
import { discoverRails } from "@/frontend/config/rails";
import { fmt, formatNumber, formatRating } from "@/shared/i18n/format";
import { pageI18n } from "@/frontend/lib/page";
import { load } from "@/frontend/lib/load";
import { pageMetadata } from "@/shared/lib/metadata";
import { distinctRows } from "@/frontend/lib/rows";
import { getGenres } from "@/backend/tmdb/lists";
import { getMoodPhotos } from "@/backend/tmdb/moods";

type Props = PageProps<"/[lang]/discover">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/discover", title: t.discover.title, description: t.discover.intro });
}

export default async function DiscoverPage({ params }: Props) {
  const { lang, t } = await pageI18n(params);
  const [genres, photos] = await Promise.all([load(t, () => Promise.all([getGenres(lang, "movie"), getGenres(lang, "tv")])), getMoodPhotos()]);
  const gems = gemsCriteria();
  const gemsText = fmt(t.gems.criteria, {
    rating: formatRating(lang, gems.minRating),
    min: formatNumber(lang, gems.minVotes),
    max: formatNumber(lang, gems.maxVotes),
    popularity: formatNumber(lang, gems.maxPopularity),
  });
  const doors = [
    { href: `/${lang}/pick`, title: t.pick.title, text: t.home.pickText, icon: "dice" },
    { href: `/${lang}/gems`, title: t.gems.title, text: t.gems.intro, icon: "gem" },
  ] as const;

  return (
    <div className="py-12">
    <div className="page-x page-width">
      <PageHeading title={t.discover.title} text={t.discover.intro} />
      <section aria-labelledby="moods-heading">
        <h2 id="moods-heading" className={`${sectionTitle} mb-5`}>{t.discover.moods}</h2>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:gap-x-6">
          {/* Eleven moods. The first counts double, so no line is left with a hole at 2, 3 or 4 across. */}
          {MOOD_IDS.map((id, i) => (
            <li key={id} className={i ? "" : "col-span-2"}><MoodTile wide={!i} photo={photos[id]} name={t.moods.names[id][0]} text={t.moods.names[id][1]} href={`/${lang}/moods/${id}`} /></li>
          ))}
        </ul>
      </section>
      <ul className="mt-14 grid gap-5 lg:grid-cols-2">
        {doors.map((door) => (
          <li key={door.href}>
            <Link href={door.href} className={`group framed relative flex h-full items-center gap-5 overflow-hidden rounded-panel p-6 sm:gap-7 sm:p-8 bg-card`}>
              <span className="absolute inset-0 bg-snow/0 transition-colors duration-200 group-hover:bg-snow/8" />
              <span className="relative flex size-14 shrink-0 items-center justify-center rounded-full bg-raise sm:size-18"><Icon name={door.icon} className="size-7 sm:size-9" /></span>
              <span className="relative min-w-0 flex-1">
                <h2 className="type-title text-2xl sm:text-3xl">{door.title}</h2>
                <span className="mt-2 block max-w-xl text-pretty text-mute sm:text-lg sm:leading-snug">{door.text}</span>
              </span>
              <Icon name="right" className="relative size-7 transition-transform duration-200 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 max-sm:hidden" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
    <div className="mt-14 space-y-9 lg:space-y-11">
      <Recommended />
      {distinctRows(discoverRails, lang).map((row) => <RailSection key={row.rail.id} row={row} lang={lang} t={t} text={row.rail.id === "hidden-gems" ? gemsText : undefined} />)}
    </div>
      <section aria-labelledby="genres-heading" className="page-x page-width mt-14">
        <h2 id="genres-heading" className={`${sectionTitle} mb-5`}>{t.discover.genres}</h2>
        {genres.ok ? (
          <div className="grid gap-10 lg:grid-cols-2">
            {([[t.common.movies, "movies", genres.data[0]], [t.common.tv, "tv", genres.data[1]]] as const).map(([label, path, list]) => (
              <div key={path}>
                <h3 className="mb-3 text-lg font-bold">{label}</h3>
                <ul className="flex flex-wrap gap-2">
                  {list.map((g) => (
                    <li key={g.id}>
                      <Link href={`/${lang}/${path}?genre=${g.id}`} className={chip}>{g.name}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          genres.notice
        )}
      </section>
    </div>
  );
}
