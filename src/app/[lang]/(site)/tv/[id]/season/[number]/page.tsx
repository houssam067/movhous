import type { Metadata } from "next";
import Link from "next/link";
import { ComingUp, episodeLabel } from "@/frontend/components/title/coming-up";
import { SeriesBackdrop } from "@/frontend/components/title/series-backdrop";
import { isoDay } from "@/backend/tmdb/lists";
import type { Episode } from "@/shared/types/title";
import { notFound } from "next/navigation";
import { button, quiet } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Rating } from "@/frontend/components/ui/rating";
import { TabsNav } from "@/frontend/components/ui/tabs-nav";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { fmt, formatDate, formatRuntime } from "@/shared/i18n/format";
import { pageI18n } from "@/frontend/lib/page";
import { load } from "@/frontend/lib/load";
import { parseId, parseSeason, titlePath, watchPath } from "@/shared/lib/paths";
import { freeTitle, playableEpisodes, sameEpisode } from "@/shared/lib/playback";
import { episodeHref } from "@/shared/lib/episode-href";
import { titleMetadata } from "@/frontend/lib/title-metadata";
import { getSeason, getTitle } from "@/backend/tmdb/details";

type Props = PageProps<"/[lang]/tv/[id]/season/[number]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lang, t }, { id, number }] = await Promise.all([pageI18n(params), params]);
  return titleMetadata("tv", id, lang, (title) => {
    const season = title.seasons.find((s) => s.number === parseSeason(number));
    return { path: `${titlePath(lang, title)}/season/${number}`, heading: `${title.title}: ${season?.name || `${t.title.season} ${number}`}` };
  });
}

export default async function SeasonPage({ params }: Props) {
  const [{ lang, t }, p] = await Promise.all([pageI18n(params), params]);
  const id = parseId(p.id);
  const number = parseSeason(p.number);
  if (!id || number === null) notFound();
  const loaded = await load(t, () => Promise.all([getTitle("tv", id, lang), getSeason(id, number, lang)]));
  if (!loaded.ok) return loaded.notice;
  const [series, season] = loaded.data;
  if (!series || !season) notFound();
  const seriesPath = titlePath(lang, series);
  const today = isoDay();
  const free = freeTitle(series);
  const playable = free?.type === "tv" ? playableEpisodes(free) : [];
  const waits = (episode: Episode) => (!episode.date || episode.date > today) && !playable.some((ref) => sameEpisode(ref, { season: number, episode: episode.number }));
  const out = season.episodes.filter((episode) => !waits(episode));
  const pageOf = (episode: number) => episodeHref(lang, series, { season: number, episode });
  const name = season.name || `${t.title.season} ${number}`;

  return (
    <div className="page-x page-width relative isolate py-10">
      <SeriesBackdrop path={series.backdrop} />
      <Link href={seriesPath} className="mb-6 inline-flex min-h-11 items-center gap-1 font-semibold text-snow underline-offset-4 hover:underline">
        <Icon name="left" />
        {fmt(t.title.backToSeries, { title: series.title })}
      </Link>
      <h1 className="type-title text-4xl sm:text-5xl lg:text-6xl">{name}</h1>
      {season.overview && <p dir="auto" className="mt-5 max-w-[70ch] text-pretty text-lg text-snow/85">{season.overview}</p>}
      {series.seasons.length > 1 && (
        <div className="mt-7">
          <TabsNav
            label={t.title.seasons}
            items={series.seasons.map((s) => ({ href: `${seriesPath}/season/${s.number}`, text: s.name || `${t.title.season} ${s.number}`, current: s.number === number }))}
          />
        </div>
      )}
      {season.episodes.length ? (
        <>
        <ol className="mt-10 grid gap-x-12 xl:grid-cols-2">
          {out.map((episode) => (
            <li key={episode.id} className="zoom-row relative transition-colors hover:bg-snow/5 grid content-start gap-x-6 gap-y-4 border-t border-line py-7 sm:grid-cols-[minmax(12rem,16rem)_1fr]">
              <div className="zoom framed relative aspect-video self-start overflow-hidden rounded-poster bg-raise">
                <TmdbImage kind="still" path={episode.still} alt="" sizes="(min-width: 640px) 16rem, 92vw" fallback={<div className="curtain absolute inset-0" />} />
              </div>
              <div>
                <h2 className="text-lg font-bold leading-snug">
                  <Link href={pageOf(episode.number)} className="after:absolute after:inset-0 after:content-['']">{episodeLabel(t, episode)}</Link>
                </h2>
                <p className="mt-1 flex flex-wrap gap-x-5 text-sm text-mute">
                  <span>{episode.date ? formatDate(lang, episode.date) : t.common.unknownYear}</span>
                  {episode.runtime && <span>{formatRuntime(lang, episode.runtime)}</span>}
                  {episode.rating !== null && <Rating value={episode.rating} lang={lang} t={t} />}
                </p>
                <p dir="auto" className="mt-3 max-w-[70ch] text-pretty">{episode.overview || t.title.noOverview}</p>
                {playable.some((ref) => sameEpisode(ref, { season: number, episode: episode.number })) && (
                  <Link href={watchPath(lang, series, { season: number, episode: episode.number })} className={button("primary", "relative z-1 mt-4")}><Icon name="play" />{fmt(t.film.watchEpisode, { n: episode.number })}</Link>
                )}
              </div>
            </li>
          ))}
        </ol>
        <ComingUp level={2} episodes={season.episodes.filter(waits)} lang={lang} t={t} href={pageOf} className={out.length ? "mt-6" : "mt-10"} />
        </>
      ) : (
        <p className={`mt-10 ${quiet}`}>{t.title.noEpisodes}</p>
      )}
    </div>
  );
}
