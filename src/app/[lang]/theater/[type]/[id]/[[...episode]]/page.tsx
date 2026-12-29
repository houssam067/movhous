import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { CSSProperties } from "react";
import { EpisodeTheater } from "@/frontend/components/player/episode-theater";
import { TitleReveal } from "@/frontend/components/motion/title-reveal";
import { TrailerTheater } from "@/frontend/components/player/trailer-theater";
import { RecordView } from "@/frontend/components/title/record-view";
import { SaveButton } from "@/frontend/components/title/save-button";
import { ShareButton } from "@/frontend/components/title/share-button";
import { TitleRail } from "@/frontend/components/title/title-rail";
import { videoArt } from "@/frontend/components/title/video-still";
import { actionRow, button } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import { Poster } from "@/frontend/components/ui/poster";
import { Rating } from "@/frontend/components/ui/rating";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { fmt, formatRuntime } from "@/shared/i18n/format";
import { pageI18n } from "@/frontend/lib/page";
import { toCard } from "@/shared/lib/card";
import { first } from "@/shared/lib/filters";
import { load } from "@/frontend/lib/load";
import { isMediaType, parseId, theaterPath, titlePath, watchPath } from "@/shared/lib/paths";
import { isOurs } from "@/shared/lib/episode-href";
import { parseEpisode } from "@/shared/lib/playback";
import { titleMetadata } from "@/frontend/lib/title-metadata";
import { selectVideo } from "@/shared/lib/videos";
import { getTitle } from "@/backend/tmdb/details";

const after = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

type Props = PageProps<"/[lang]/theater/[type]/[id]/[[...episode]]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lang, t }, { type, id, episode }] = await Promise.all([pageI18n(params), params]);
  if (!isMediaType(type)) return {};
  const at = parseEpisode(episode);
  return titleMetadata(type, id, lang, (title) => ({
    path: theaterPath(lang, title, undefined, at),
    heading: fmt(t.theater.title, { title: at ? `${title.title}${t.common.comma}${fmt(t.rails.episode, { season: at.season, number: at.episode })}` : title.title }),
    // The pages of episodes mostly show the same trailers.
    index: title.videos.length > 0 && !episode,
  }));
}

export default async function TheaterPage({ params, searchParams }: Props) {
  const [{ lang, t }, { type, id: param, episode: parts }, query] = await Promise.all([pageI18n(params), params, searchParams]);
  const id = parseId(param);
  if (!isMediaType(type) || !id) notFound();
  const loaded = await load(t, () => getTitle(type, id, lang));
  if (!loaded.ok) return <main id="content">{loaded.notice}</main>;
  const title = loaded.data;
  if (!title) notFound();
  const card = toCard(title);
  if (parts) {
    const at = parseEpisode(parts);
    if (type !== "tv" || !at) notFound();
    if (isOurs(id, at)) redirect(watchPath(lang, title, at));
    return <EpisodeTheater series={title} at={at} requested={first(query.v)} lang={lang} t={t} />;
  }
  const video = selectVideo(title.videos, first(query.v));
  const related = title.recommended.length ? title.recommended : title.similar;

  const presentation = (
    <article className="stage-notes page-x page-width mt-10 grid gap-8 sm:grid-cols-[10rem_1fr] lg:mt-12">
      <div className="scale-in hidden sm:block" style={after(250)}><Poster path={title.poster} title={title.title} sizes="10rem" /></div>
      <div>
        <h1 dir="auto" className="type-title text-3xl sm:text-5xl"><TitleReveal text={title.title} delay={300} /></h1>
        <p style={after(480)} className="rise mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 font-semibold">
          <Rating value={title.rating} lang={lang} t={t} />
          {title.year && <span>{title.year}</span>}
          {title.runtime && <span>{formatRuntime(lang, title.runtime)}</span>}
          <span>{title.genres.map((g) => g.name).join(t.common.comma)}</span>
        </p>
        <p dir="auto" style={after(560)} className="rise mt-4 max-w-[70ch] text-pretty text-snow/85" lang={title.overviewIsFallback ? "en" : undefined}>{title.overview || t.title.noSynopsis}</p>
        <div style={after(640)} className={`rise mt-6 ${actionRow}`}>
          <Link href={titlePath(lang, title)} className={button("light")}>{t.actions.moreDetails}</Link>
          <SaveButton title={card} list="watchlist" look="ghost" />
          <SaveButton title={card} list="favorites" look="ghost" />
          <ShareButton title={title.title} />
        </div>
        {video && <p className="mt-5 text-sm text-mute">{t.theater.privacy}</p>}
      </div>
    </article>
  );

  return (
    <main id="content" tabIndex={-1} className="relative isolate pb-20 outline-none">
      {/* The film's own light spills into the room around the screen. */}
      <div aria-hidden="true" className="house-light absolute inset-x-0 -top-(--header) -z-10 h-[min(64rem,120svh)] overflow-hidden">
        <TmdbImage kind="backdrop" path={title.backdrop} alt="" sizes="30vw" className="scale-125 blur-3xl" fallback={null} />
        <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/40 to-ink/60" />
      </div>
      <RecordView title={card} />
      {video ? (
        <TrailerTheater title={card} videos={title.videos} art={videoArt(title, title.videos.length)} initialKey={video.key}>{presentation}</TrailerTheater>
      ) : (
        <>
          <Notice title={t.theater.noneTitle} text={fmt(t.theater.noneText, { title: title.title })} />
          {presentation}
        </>
      )}
      {related.length > 0 && <div className="mt-14"><TitleRail title={t.title.similar} titles={related.map(toCard)} /></div>}
    </main>
  );
}
