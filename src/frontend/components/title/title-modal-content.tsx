import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { WindowScene } from "@/frontend/components/motion/window-scene";
import { actionRow, button, noAction } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Notice } from "@/frontend/components/ui/notice";
import { Poster } from "@/frontend/components/ui/poster";
import { Rating } from "@/frontend/components/ui/rating";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { formatDate, formatRuntime, plural } from "@/shared/i18n/format";
import { toCard } from "@/shared/lib/card";
import { load } from "@/frontend/lib/load";
import { parseId, personPath, theaterPath, titlePath } from "@/shared/lib/paths";
import { getTitle } from "@/backend/tmdb/details";
import { getReadableLogo } from "@/backend/tmdb/logo";
import type { MediaType, PersonCredit } from "@/shared/types/title";
import { CastRail } from "./cast-rail";
import { FollowButton } from "./follow-button";
import { LogoTitle } from "./logo-title";
import { RecordView } from "./record-view";
import { PosterLight } from "./poster-light";
import { SaveButton } from "./save-button";
import { TitleGrid } from "./title-grid";
import { VideoList } from "./video-list";
import { WatchFilm } from "./watch-film";

const SIMILAR = 12;

function People({ people, lang }: { people: PersonCredit[]; lang: Locale }) {
  return people.map((person, i) => (
    <span key={person.id}>
      <Link href={personPath(lang, person)} className="underline-offset-4 hover:underline"><bdi>{person.name}</bdi></Link>
      {i < people.length - 1 && ", "}
    </span>
  ));
}

export async function TitleModalContent({ type, param, lang, t }: { type: MediaType; param: string; lang: Locale; t: Dictionary }) {
  const id = parseId(param);
  const loaded = id ? await load(t, () => getTitle(type, id, lang)) : null;
  const title = loaded?.ok ? loaded.data : null;
  if (!title) {
    return (
      <div id="modal-title" className="pt-10">
        {loaded && !loaded.ok ? loaded.notice : <Notice title={t.errors.notFoundTitle} text={t.errors.notFoundText} />}
      </div>
    );
  }
  const logo = await getReadableLogo(title.logos, title.backdrop, "beside");
  const card = toCard(title);
  const related = (title.recommended.length ? title.recommended : title.similar).slice(0, SIMILAR);
  const facts: [string, ReactNode][] = [
    [type === "movie" ? t.title.director : t.title.creator, title.leads.length ? <People key="leads" people={title.leads} lang={lang} /> : null],
    [t.title.cast, title.cast.length ? <People key="cast" people={title.cast.slice(0, 4)} lang={lang} /> : null],
    [t.title.genres, title.genres.map((g) => g.name).join(t.common.comma)],
    [type === "movie" ? t.title.releaseDate : t.title.firstAired, title.date && formatDate(lang, title.date)],
    [t.title.seasonsLabel, type === "tv" && title.seasonCount ? String(title.seasonCount) : null],
  ];

  return (
    <article className="relative isolate">
      <RecordView title={card} />
      <PosterLight poster={title.poster} backdrop={title.backdrop} className="top-0 h-[min(75rem,100%)]" />
      <div className="lights-down relative isolate flex min-h-[min(34rem,70vh)] in-data-[theme=light]:overflow-clip in-data-[theme=light]:bg-ink flex-col justify-end">
        <WindowScene type={title.type} id={title.id}>
          <div className="window-fade absolute inset-0 -z-10 overflow-hidden">
            <TmdbImage kind="backdrop" path={title.backdrop} alt="" sizes="(min-width: 1024px) 64rem, max(100vw, 90svh)" preload className="object-[50%_20%]" fallback={<div className="curtain absolute inset-0 opacity-50" />} />
          </div>
        </WindowScene>
        <div className="flex items-end gap-7 px-5 pb-6 pt-48 sm:px-10 short:pt-24">
          <div className="hidden w-40 shrink-0 shadow-2xl md:block short:w-28"><Poster path={title.poster} title={title.title} sizes="10rem" preload /></div>
          <div className="relative isolate min-w-0">
            <div aria-hidden="true" className="word-shade absolute inset-0 -z-1" />
            <LogoTitle id="modal-title" title={title.title} logo={logo} delay={120} text={title.title.length > 28 ? "text-3xl sm:text-4xl" : "text-4xl sm:text-5xl lg:text-6xl"} />
            <p style={{ "--d": "260ms" } as CSSProperties} className="rise mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold">
              <Rating value={title.rating} lang={lang} t={t} />
              {title.votes > 0 && <span className="font-normal text-snow/80">{plural(lang, title.votes, t.title.votes)}</span>}
              {title.year && <span>{title.year}</span>}
              {title.runtime && <span>{formatRuntime(lang, title.runtime)}</span>}
            </p>
            <div style={{ "--d": "340ms" } as CSSProperties} className={`rise mt-5 ${actionRow}`}>
              <WatchFilm title={{ type, id: title.id, title: title.title }} />
              {title.videos.length > 0 ? (
                <Link href={theaterPath(lang, title)} className={button("ghost")}><Icon name="play" />{t.actions.trailer}</Link>
              ) : (
                <span className={noAction}><Icon name="info" className="size-5" />{t.actions.noTrailer}</span>
              )}
              {type === "tv" && <FollowButton title={card} />}
              <SaveButton title={card} list="watchlist" look="ghost" compact />
              <SaveButton title={card} list="favorites" look="ghost" compact />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-11 pb-12 pt-3">
        <div style={{ "--d": "420ms" } as CSSProperties} className="rise grid gap-8 px-5 sm:px-10 md:grid-cols-[3fr_2fr]">
          <div>
            {title.overviewIsFallback && <p className="mb-2 text-sm text-mute">{t.title.synopsisFallback}</p>}
            <p dir="auto" className="text-pretty text-lg" lang={title.overviewIsFallback ? "en" : undefined}>{title.overview || t.title.noSynopsis}</p>
            {/* A plain link: only a real page load leaves the window for the full page. */}
            <a href={titlePath(lang, title)} className="mt-4 inline-flex min-h-11 items-center gap-2 font-bold underline-offset-4 hover:underline">{t.actions.fullPage}<Icon name="external" className="size-4" /></a>
          </div>
          <dl className="space-y-2.5">
            {facts.map(([label, value]) => value && <div key={label}><dt className="inline text-mute">{label} </dt><dd className="inline font-medium">{value}</dd></div>)}
          </dl>
        </div>
        <div className="in-window"><VideoList title={title} lang={lang} t={t} /></div>
        {title.cast.length > 0 && <div className="in-window"><CastRail title={t.title.cast} cast={title.cast} lang={lang} /></div>}
        {related.length > 0 && (
          <section aria-labelledby="modal-related" className="px-5 sm:px-10">
            <h3 id="modal-related" className="type-title mb-5 text-xl sm:text-2xl">{t.title.similar}</h3>
            <TitleGrid titles={related.map(toCard)} />
          </section>
        )}
      </div>
    </article>
  );
}
