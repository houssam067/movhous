import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FilmPlayer, type EpisodeLink } from "@/frontend/components/player/film-player";
import { EpisodePanel } from "@/frontend/components/title/episode-panel";
import { RecordView } from "@/frontend/components/title/record-view";
import { SaveButton } from "@/frontend/components/title/save-button";
import { ShareButton } from "@/frontend/components/title/share-button";
import { SideTitles } from "@/frontend/components/title/side-titles";
import { actionRow, button } from "@/frontend/components/ui/button";
import { Poster } from "@/frontend/components/ui/poster";
import { Rating } from "@/frontend/components/ui/rating";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import type { Playable } from "@/shared/config/films";
import { fmt, formatRuntime } from "@/shared/i18n/format";
import { pageI18n } from "@/frontend/lib/page";
import { toCard, type CardTitle } from "@/shared/lib/card";
import { load } from "@/frontend/lib/load";
import { isMediaType, parseId, titlePath, watchPath } from "@/shared/lib/paths";
import { findPlayable, freeTitle, parseEpisode, playableEpisodes, sameEpisode, type EpisodeRef } from "@/shared/lib/playback";
import { titleMetadata } from "@/frontend/lib/title-metadata";
import { getSeason, getTitle } from "@/backend/tmdb/details";

type Props = PageProps<"/[lang]/watch/[type]/[id]/[[...episode]]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lang, t }, { type, id, episode }] = await Promise.all([pageI18n(params), params]);
  if (!isMediaType(type)) return {};
  const at = parseEpisode(episode);
  return titleMetadata(type, id, lang, (title) => ({
    path: watchPath(lang, title, at),
    heading: fmt(t.film.pageTitle, {
      title: at ? `${title.title}${t.common.comma}${fmt(t.rails.episode, { season: at.season, number: at.episode })}` : title.title,
    }),
  }));
}

export default async function WatchPage({ params }: Props) {
  const [{ lang, t }, { type, id: param, episode: parts }] = await Promise.all([pageI18n(params), params]);
  const id = parseId(param);
  if (!isMediaType(type) || !id) notFound();

  const free = freeTitle({ type, id });
  const order = free?.type === "tv" ? playableEpisodes(free) : [];
  const parsed = parseEpisode(parts);
  if (parts && !parsed) notFound();

  const at: EpisodeRef | null =
    parsed ?? (free?.type === "tv" ? order[0] ?? { season: 1, episode: 1 } : type === "tv" ? { season: 1, episode: 1 } : null);

  const loaded = await load(t, () => Promise.all([getTitle(type, id, lang), at ? getSeason(id, at.season, lang) : null]));
  if (!loaded.ok) return <main id="content">{loaded.notice}</main>;

  const [title, season] = loaded.data;
  if (!title) notFound();

  const rawPlayable = findPlayable(type, id, at, title.imdbId);
  const playable: Playable = rawPlayable ?? { sources: [], subtitles: {} };

  const card: CardTitle = toCard(title);
  const seasonRefs: EpisodeRef[] =
    at && season?.episodes?.length
      ? season.episodes
          .map((e) => ({ season: at.season, episode: e.number }))
          .sort((a, b) => a.episode - b.episode)
      : [];
  const navOrder = free?.type === "tv" ? order : seasonRefs;

  const info = (ref: EpisodeRef) =>
    ref.season === at?.season ? season?.episodes.find((e) => e.number === ref.episode) : undefined;
  const label = (ref: EpisodeRef) => {
    const name = info(ref)?.name;
    return `${fmt(t.rails.episode, { season: ref.season, number: ref.episode })}${name ? `: ${name}` : ""}`;
  };
  const link = (ref: EpisodeRef | undefined): EpisodeLink | null =>
    ref ? { ...ref, label: label(ref), href: watchPath(lang, title, ref) } : null;
  const index = navOrder.findIndex((ref) => sameEpisode(ref, at));
  const current = at && info(at);
  const licence = free?.licence;
  const others = [...title.recommended, ...title.similar]
    .filter((other, i, list) => list.findIndex((o) => o.type === other.type && o.id === other.id) === i)
    .map(toCard);

  const allSeasonRefs: EpisodeRef[] =
    free?.type === "tv"
      ? order
      : title.seasons.flatMap((s) => {
          const count =
            s.number === at?.season && season?.episodes?.length
              ? Math.max(s.episodeCount, ...season.episodes.map((e) => e.number))
              : s.episodeCount;
          return Array.from({ length: Math.max(0, count) }, (_, i) => ({ season: s.number, episode: i + 1 }));
        });

  return (
    <main id="content" tabIndex={-1} className="relative isolate pb-20 outline-none">
      <div aria-hidden="true" className="house-light absolute inset-x-0 -top-(--header) -z-10 h-[min(64rem,120svh)] overflow-hidden">
        <TmdbImage kind="backdrop" path={title.backdrop} alt="" sizes="30vw" className="scale-125 blur-3xl" fallback={null} />
        <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/40 to-ink/60" />
      </div>
      <RecordView title={card} />
      <FilmPlayer
        key={at ? `${type}-${id}-${at.season}-${at.episode}` : `${type}-${id}-film`}
        title={card}
        imdbId={title.imdbId}
        line={at && label(at)}
        name={at ? `${title.title}, ${label(at)}` : title.title}
        playable={{ sources: playable.sources, subtitles: playable.subtitles, embed: playable.embed }}
        episode={at}
        previous={index > 0 ? link(navOrder[index - 1]) : null}
        next={index >= 0 && index + 1 < navOrder.length ? link(navOrder[index + 1]) : null}
        aside={
          <div className="grid gap-5">
            {at && (
              <EpisodePanel
                series={{ type: "tv", id: title.id, title: title.title }}
                company={title.companies[0] ?? null}
                seasons={title.seasons.map((s) => ({
                  number: s.number,
                  name: s.name || `${t.title.season} ${s.number}`,
                  count: s.episodeCount,
                }))}
                at={at}
                episodes={season?.episodes ?? []}
                playable={allSeasonRefs}
              />
            )}
            {others.length > 0 && <SideTitles all={others} related={title.similar.map(toCard)} />}
          </div>
        }
      >
        <article className="mt-2 grid gap-8 sm:grid-cols-[10rem_1fr]">
          <div className="hidden sm:block">
            <Poster path={title.poster} title={title.title} sizes="10rem" />
          </div>
          <div>
            <h1 dir="auto" className="type-title text-3xl sm:text-5xl">{title.title}</h1>
            {at && <p className="mt-3 text-xl font-bold">{label(at)}</p>}
            <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 font-semibold">
              <Rating value={title.rating} lang={lang} t={t} />
              {title.year && <span>{title.year}</span>}
              {(current?.runtime ?? title.runtime) && <span>{formatRuntime(lang, (current?.runtime ?? title.runtime)!)}</span>}
              <span>{title.genres.map((g) => g.name).join(t.common.comma)}</span>
            </p>
            <p className="mt-4 max-w-[70ch] text-pretty text-snow/85" lang={!current?.overview && title.overviewIsFallback ? "en" : undefined}>
              {current?.overview || title.overview || t.title.noSynopsis}
            </p>
            <div className={`mt-6 ${actionRow}`}>
              <Link href={titlePath(lang, title)} className={button("light")}>
                {t.actions.moreDetails}
              </Link>
              <SaveButton title={card} list="watchlist" look="ghost" />
              <SaveButton title={card} list="favorites" look="ghost" />
              <ShareButton title={title.title} />
            </div>
            {licence && (
              <p className="mt-5 max-w-[80ch] text-sm text-mute">
                {t.film.licence}{" "}
                <a href={licence.url} target="_blank" rel="noopener" className="font-semibold text-snow underline underline-offset-4">
                  {licence.name}
                </a>
                . {fmt(t.film.credit, { name: licence.credit })}{" "}
                <a href={licence.source} target="_blank" rel="noopener" className="font-semibold text-snow underline underline-offset-4">
                  {t.film.source}
                </a>
                .{licence.usOnly && ` ${t.film.usOnly}`}
              </p>
            )}
          </div>
        </article>
      </FilmPlayer>
    </main>
  );
}
