"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type MouseEvent } from "react";
import { NoTrailer } from "@/frontend/components/player/no-trailer";
import { TrailerTheater, type TheaterVideo } from "@/frontend/components/player/trailer-theater";
import { WatchSwitches } from "@/frontend/components/player/watch-switches";
import { watchAside, watchDetails, watchGrid, watchStage } from "@/frontend/components/player/watch-grid";
import { episodeLabel } from "@/frontend/components/title/coming-up";
import { EpisodePanel } from "@/frontend/components/title/episode-panel";
import { SaveButton } from "@/frontend/components/title/save-button";
import { ServiceLink, ServiceNote } from "@/frontend/components/title/service-link";
import { ShareButton } from "@/frontend/components/title/share-button";
import { actionRow, button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Rating } from "@/frontend/components/ui/rating";
import { usePlayerSettings } from "@/frontend/hooks/use-watching";
import { fmt, formatDate, formatRuntime } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";
import { episodeHref, isOurs } from "@/shared/lib/episode-href";
import { plainClick } from "@/frontend/lib/plain-click";
import { titlePath } from "@/shared/lib/paths";
import type { EpisodeRef } from "@/shared/lib/playback";
import { selectVideo } from "@/shared/lib/videos";
import type { TheaterEpisode, WatchInfo } from "@/shared/types/title";

interface Props {
  card: CardTitle & { type: "tv" };
  series: { company: string | null; backdrop: string | null; watch: WatchInfo; seasons: { number: number; name: string; count: number }[] };
  playable: EpisodeRef[];
  /** The episode of the address. */
  first: TheaterEpisode;
  /** The video of the address. */
  requested?: string;
}

/** The address and the name of the tab follow, so that a reload or a shared link opens the episode on the screen. */
function follow(href: string, from: string, to: string) {
  window.history.replaceState(null, "", href);
  document.title = document.title.replace(from, to);
}

/** The screen, the episode and the list. Another episode comes in without leaving the page, so the player and the list stay as they are. */
export function EpisodeStage({ card, series, playable, first, requested }: Props) {
  const { lang, t } = useI18n();
  const router = useRouter();
  const [shown, setShown] = useState(first);
  const [asked, setAsked] = useState(requested);
  /** The video before ended, and the next episode followed by itself. */
  const [goesOn, setGoesOn] = useState(false);
  const { autoplayNext } = usePlayerSettings();
  const latest = useRef(0);

  async function choose(at: EpisodeRef, byItself = false) {
    const request = ++latest.current;
    const href = episodeHref(lang, card, at);
    try {
      const response = await fetch(`/api/theater/${card.id}/${at.season}/${at.episode}?lang=${lang}`);
      if (!response.ok) throw new Error(String(response.status));
      const found: TheaterEpisode = await response.json();
      // Another episode may have been chosen in the meantime.
      if (request !== latest.current) return;
      setShown(found);
      setGoesOn(byItself);
      setAsked(undefined);
      follow(href, label(shown.at), label(at));
    } catch {
      // The page of the episode says what is wrong, or simply works.
      if (request === latest.current) router.replace(href, { scroll: false });
    }
  }
  function stepTo(event: MouseEvent, at: EpisodeRef) {
    if (!plainClick(event) || isOurs(card.id, at)) return;
    event.preventDefault();
    void choose(at);
  }

  const label = (at: EpisodeRef) => fmt(t.rails.episode, { season: at.season, number: at.episode });
  const { episode, episodes, previous, next, summary, inEnglish, waits } = shown;
  const seasonName = shown.seasonName || `${t.title.season} ${shown.at.season}`;
  const videos: TheaterVideo[] = shown.videos.map(({ source, ...video }) => {
    const text = fmt(t.theater.from[source], { kind: t.theater.kinds[video.kind].toLocaleLowerCase(lang), season: seasonName });
    return { ...video, apart: source !== "series", label: text[0].toLocaleUpperCase(lang) + text.slice(1) };
  });
  const video = selectVideo(videos, asked);
  const place = (to: NonNullable<TheaterEpisode["next"]>) => `${label(to)}: ${to.name || fmt(t.title.episodeN, { n: to.episode })}`;

  const panel = (
    <EpisodePanel
      onChoose={(at) => void choose(at)}
      series={card}
      company={series.company}
      seasons={series.seasons}
      at={shown.at}
      episodes={episodes}
      playable={playable}
    />
  );
  const details = (
    <article className="stage-notes mt-2">
      <p className="text-lg font-bold"><Link href={titlePath(lang, card)} className="underline-offset-4 hover:underline"><bdi>{card.title}</bdi></Link></p>
      <h1 aria-live="polite" className="type-title mt-1 text-balance text-3xl sm:text-4xl xl:text-5xl">{episodeLabel(t, episode)}</h1>
      <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 font-semibold">
        <span>{seasonName}</span>
        {episode.rating !== null && <Rating value={episode.rating} lang={lang} t={t} />}
        <span>{episode.date ? formatDate(lang, episode.date) : t.title.noDate}</span>
        {episode.runtime && <span>{formatRuntime(lang, episode.runtime)}</span>}
        {waits && <span className="text-mute">{t.title.notAired}</span>}
      </p>
      {inEnglish && <p className="mt-4 text-sm text-mute">{t.title.synopsisFallback}</p>}
      <p dir="auto" className={`${inEnglish ? "mt-1" : "mt-4"} max-w-[70ch] text-pretty text-snow/85`} lang={inEnglish ? "en" : undefined}>{summary || t.title.noOverview}</p>
      <div className={`mt-6 ${actionRow}`}>
        {!waits && <ServiceLink title={card} watch={series.watch} className="max-w-full" />}
        <Link href={titlePath(lang, card)} className={button("light")}>{t.actions.moreDetails}</Link>
        <SaveButton title={card} list="watchlist" look="ghost" compact />
        <SaveButton title={card} list="favorites" look="ghost" compact />
        <ShareButton title={card.title} compact />
      </div>
      {!waits && <ServiceNote watch={series.watch} className="mt-1" />}
      {video && <p className="mt-5 text-sm text-mute">{t.theater.privacy}</p>}
    </article>
  );

  const bar = (
    <div className="mx-auto mt-4 flex w-full max-w-[calc(88svh*16/9)] flex-wrap items-center gap-3 bg-raise p-3 max-sm:px-4 sm:rounded-panel">
      <WatchSwitches autoplay />
      {(previous || next) && (
        <nav aria-label={t.title.episodesLabel} className="ms-auto flex min-w-0 max-w-full flex-wrap gap-3 max-sm:w-full">
          {previous && <Link replace scroll={false} href={episodeHref(lang, card, previous)} onClick={(event) => stepTo(event, previous)} aria-label={fmt(t.film.previousOf, { name: place(previous) })} className={button("ghost", "max-sm:w-full")}><Icon name="previousItem" />{t.common.previous}</Link>}
          {next && <Link replace scroll={false} href={episodeHref(lang, card, next)} onClick={(event) => stepTo(event, next)} className={button("primary", "max-w-full max-sm:w-full")}><span className="min-w-0 truncate">{t.film.nextEpisode}: {place(next)}</span><Icon name="nextItem" /></Link>}
        </nav>
      )}
    </div>
  );

  if (video) return <TrailerTheater title={card} videos={videos} art={shown.art} initialKey={video.key} place={`${shown.at.season}-${shown.at.episode}`} goesOn={goesOn} onEnded={() => autoplayNext && next && void choose(next, true)} bar={bar} aside={panel}>{details}</TrailerTheater>;
  return (
    <div className={watchGrid}>
      <div className="min-w-0"><NoTrailer picture={episode.still ?? series.backdrop} text={t.theater.noneShort} className={watchStage} />{bar}</div>
      <div className={watchAside}>{panel}</div>
      <div className={watchDetails}>{details}</div>
    </div>
  );
}
