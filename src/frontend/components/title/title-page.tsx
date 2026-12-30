import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Scene } from "@/frontend/components/motion/scene";
import { actionRow, button, noAction, quiet, sectionTitle } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Poster } from "@/frontend/components/ui/poster";
import { Rating } from "@/frontend/components/ui/rating";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { formatDate, formatRuntime, languageName, plural } from "@/shared/i18n/format";
import { toCard } from "@/shared/lib/card";
import { load } from "@/frontend/lib/load";
import { parseId, theaterPath } from "@/shared/lib/paths";
import { freeTitle } from "@/shared/lib/playback";
import { getTitle } from "@/backend/tmdb/details";
import { getReadableLogo } from "@/backend/tmdb/logo";
import type { MediaType, TitleDetails } from "@/shared/types/title";
import { BillingBlock } from "./billing-block";
import { CastRail } from "./cast-rail";
import { EpisodeRatings } from "./episode-ratings";
import { Episodes } from "./episodes";
import { FollowButton } from "./follow-button";
import { LogoTitle } from "./logo-title";
import { RecordView } from "./record-view";
import { PageArt } from "./page-art";
import { PosterLight } from "./poster-light";
import { SaveButton } from "./save-button";
import { SeasonRail } from "./season-list";
import { ShareButton } from "./share-button";
import { TitleTabs } from "./title-tabs";
import { TitleRail } from "./title-rail";
import { VideoList } from "./video-list";
import { WatchFilm } from "./watch-film";
import { ServiceLink, ServiceNote } from "./service-link";

const after = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

function structuredData(title: TitleDetails) {
  return {
    "@context": "https://schema.org",
    "@type": title.type === "movie" ? "Movie" : "TVSeries",
    name: title.title,
    description: title.overview || undefined,
    datePublished: title.date ?? undefined,
    genre: title.genres.map((g) => g.name),
    actor: title.cast.slice(0, 5).map((p) => ({ "@type": "Person", name: p.name })),
    [title.type === "movie" ? "director" : "creator"]: title.leads.map((p) => ({ "@type": "Person", name: p.name })),
  };
}

function Facts({ title, lang, t }: { title: TitleDetails; lang: Locale; t: Dictionary }) {
  const movie = title.type === "movie";
  const facts: [string, string | null | false][] = [
    [t.title.originalTitle, title.originalTitle !== title.title && title.originalTitle],
    [movie ? t.title.releaseDate : t.title.firstAired, title.date ? formatDate(lang, title.date) : t.common.unknownYear],
    [movie ? t.title.runtime : t.title.episodeRuntime, title.runtime ? formatRuntime(lang, title.runtime) : null],
    [t.title.seasonsLabel, !movie && title.seasonCount ? String(title.seasonCount) : null],
    [t.title.episodesLabel, !movie && title.episodeCount ? String(title.episodeCount) : null],
    [t.title.status, title.status ? (t.title.statuses[title.status] ?? title.status) : null],
    [t.title.language, title.originalLanguage ? languageName(lang, title.originalLanguage) : null],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3 xl:grid-cols-4">
      {facts.map(([label, value]) =>
        value ? (
          <div key={label}>
            <dt className="text-sm text-mute">{label}</dt>
            <dd className="font-semibold first-letter:uppercase">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

export async function TitlePage({ type, param, lang, t }: { type: MediaType; param: string; lang: Locale; t: Dictionary }) {
  const id = parseId(param);
  if (!id) notFound();
  const loaded = await load(t, () => getTitle(type, id, lang));
  if (!loaded.ok) return loaded.notice;
  const title = loaded.data;
  if (!title) notFound();
  const logo = await getReadableLogo(title.logos, title.backdrop, "beside");
  const card = toCard(title);
  const free = Boolean(freeTitle(title));
  const videos = <VideoList title={title} lang={lang} t={t} />;
  const people = (
    <>
      {title.cast.length > 0 ? (
        <CastRail title={t.title.cast} cast={title.cast} lang={lang} />
      ) : (
        <section className="page-x page-width"><h2 className={`${sectionTitle} mb-4`}>{t.title.cast}</h2><p className={quiet}>{t.title.noCast}</p></section>
      )}
      <BillingBlock title={title} lang={lang} t={t} />
    </>
  );
  /** Countries where a service has this title. */
  const hasServices = title.watch.countries.some((c) => Object.keys(c.offers).length > 0);

  return (
    <article className="relative isolate">
      <RecordView title={card} />
      {/* "<" is escaped so text from TMDB can never close the script element. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(title)).replace(/</g, "\\u003c") }} />

      <PosterLight poster={title.poster} backdrop={title.backdrop} className="-top-(--header) h-[min(110rem,200vh)]" />
      <div className="lights-down ground relative isolate -mt-(--header) in-data-[theme=light]:overflow-clip">
        <Scene type={title.type} id={title.id}>
          <div className="scene-fade absolute inset-x-0 top-0 -z-10 h-[min(52rem,88vh)] max-md:h-[min(40rem,68svh)] overflow-hidden">
            <div className="scene-parallax absolute inset-0">
              <PageArt wide={title.backdrop} tall={title.plainPoster} className="object-top" />
            </div>
            <div className="absolute inset-0 bg-linear-to-r rtl:bg-linear-to-l from-ink/90 via-ink/65 to-transparent max-md:hidden lg:via-ink/50" />
          </div>
        </Scene>
        <div className="page-x page-width grid grid-cols-[minmax(0,1fr)] gap-8 pt-[36svh] md:grid-cols-[15rem_1fr] md:gap-10 lg:grid-cols-[minmax(12rem,19rem)_1fr] lg:gap-12 md:pt-56 short:grid-cols-[9rem_1fr] short:gap-8 short:pt-24">
          {/* On phones the picture above is the poster. */}
          <div className="scale-in max-md:hidden">
            <Poster path={title.poster} title={title.title} alt="" sizes="(min-width: 1024px) 19rem, (min-width: 768px) 15rem, 1px" preload />
          </div>
          <div className="relative isolate w-fit max-w-full max-sm:w-full self-end">
            <div aria-hidden="true" className="word-shade absolute inset-0 -z-1" />
            <LogoTitle level={1} title={title.title} logo={logo} delay={120} first text={title.title.length > 28 ? "text-3xl sm:text-4xl lg:text-6xl short:text-2xl" : "text-4xl sm:text-5xl lg:text-6xl xl:text-7xl short:text-4xl"} />
            {title.tagline && <p dir="auto" style={after(260)} className="rise mt-4 text-pretty text-xl text-snow/90 short:mt-2 short:text-base">{title.tagline}</p>}
            <p style={after(330)} className="rise mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 font-semibold short:mt-3">
              <Rating value={title.rating} lang={lang} t={t} />
              {title.votes > 0 && <span className="font-normal text-snow/80">{plural(lang, title.votes, t.title.votes)}</span>}
              {title.year && <span>{title.year}</span>}
              {title.runtime && <span>{formatRuntime(lang, title.runtime)}</span>}
            </p>
            {title.genres.length > 0 && (
              <ul aria-label={t.title.genres} style={after(400)} className="tabs rise mt-5 flex gap-2 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 md:flex-wrap short:mt-3">
                {title.genres.map((genre) => (
                  <li key={genre.id} className="shrink-0">
                    <Link href={`/${lang}/${type === "movie" ? "movies" : "tv"}?genre=${genre.id}`} className="inline-flex min-h-9 items-center whitespace-nowrap rounded-full border border-snow/25 pointer-coarse:min-h-11 bg-ink/50 px-4 text-sm font-semibold transition-colors hover:border-snow hover:bg-ink">
                      {genre.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div style={after(470)} className={`rise mt-7 short:mt-4 ${actionRow}`}>
              <WatchFilm title={{ type, id, title: title.title }} className="lg:min-h-13 lg:px-7 lg:text-lg" />
              {!free && hasServices && <ServiceLink title={{ type, id: title.id, title: title.title }} watch={title.watch} className="max-w-full lg:min-h-13 lg:px-7 lg:text-lg" />}
              {title.videos.length > 0 ? (
                <Link href={theaterPath(lang, title)} className={button("ghost", "lg:min-h-13 lg:px-7 lg:text-lg")}><Icon name="play" />{t.actions.trailer}</Link>
              ) : (
                <span className={noAction}><Icon name="info" className="size-5" />{t.actions.noTrailer}</span>
              )}
              {type === "tv" && <FollowButton title={card} />}
              <SaveButton title={card} list="watchlist" look="ghost" compact />
              <SaveButton title={card} list="favorites" look="ghost" compact />
              <ShareButton title={title.title} compact />
            </div>
            {!free && hasServices && <div style={after(520)} className="rise mt-2"><ServiceNote watch={title.watch} /></div>}
          </div>
        </div>
      </div>

      <div className="scroll-in relative mt-14 space-y-16">
        <div className="page-x page-width grid gap-12 lg:grid-cols-2">
          <section aria-labelledby="synopsis-heading">
            <h2 id="synopsis-heading" className="type-title mb-4 text-xl sm:text-2xl">{t.title.synopsis}</h2>
            {title.overviewIsFallback && <p className="mb-2 text-sm text-mute">{t.title.synopsisFallback}</p>}
            <p dir="auto" className="max-w-[70ch] text-pretty text-lg" lang={title.overviewIsFallback ? "en" : undefined}>{title.overview || t.title.noSynopsis}</p>
          </section>
          <section aria-labelledby="facts-heading">
            <h2 id="facts-heading" className="type-title mb-4 text-xl sm:text-2xl">{t.title.details}</h2>
            <Facts title={title} lang={lang} t={t} />
          </section>
        </div>

        {type === "tv" ? (
          <div>
            <TitleTabs
              label={t.title.parts}
              tabs={[
                { key: "episodes", name: t.title.episodesLabel, content: <><Episodes title={title} lang={lang} t={t} />{title.seasons.length > 0 && <SeasonRail title={title} lang={lang} t={t} />}</> },
                { key: "ratings", name: t.title.ratingsTab, content: <EpisodeRatings title={title} lang={lang} t={t} /> },
                { key: "cast", name: t.title.cast, content: people },
                { key: "videos", name: t.title.videosTab, content: videos },
              ]}
            />
          </div>
        ) : <>{videos}{people}</>}
        {title.recommended.length > 0 && <TitleRail title={t.title.recommended} titles={title.recommended.map(toCard)} />}
        {title.similar.length > 0 && <TitleRail title={t.title.similar} titles={title.similar.map(toCard)} />}
        {!title.recommended.length && !title.similar.length && (
          <section className="page-x page-width"><h2 className={`${sectionTitle} mb-4`}>{t.title.similar}</h2><p className={quiet}>{t.title.noRelated}</p></section>
        )}
      </div>
    </article>
  );
}
