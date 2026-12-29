"use client";

import Link from "next/link";
import { TitleLink } from "@/frontend/components/title/title-link";
import { Icon } from "@/frontend/components/ui/icons";
import { Poster } from "@/frontend/components/ui/poster";
import { Rating } from "@/frontend/components/ui/rating";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { useLibraryActions } from "@/frontend/hooks/use-library";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";
import { toSaved, type ListName } from "@/shared/lib/library";
import { episodeHref } from "@/shared/lib/episode-href";
import type { EpisodeRef } from "@/shared/lib/playback";
import { titlePath } from "@/shared/lib/paths";
import { setOrigin } from "@/frontend/lib/window-origin";
import { useInModal } from "./modal-context";
import { SaveButton } from "./save-button";

interface Props {
  title: CardTitle;
  /** A second line, such as the role someone played or a release date. */
  note?: string;
  /** For lists of new episodes: the card opens this one, not the details. */
  at?: EpisodeRef;
  /** Adds a remove button for a library page. */
  removeFrom?: ListName;
  headingLevel?: 2 | 3;
  /** Rows show the artwork alone. The title stays available to screen readers. */
  plain?: boolean;
  /** Leaves out the year and the rating, where the note says what matters. */
  brief?: boolean;
  /** The wide photo in place of the poster. */
  wide?: boolean;
}

export const POSTER_SIZES = "(min-width: 1536px) 16rem, (min-width: 1024px) 15rem, (min-width: 640px) 12rem, 46vw";

/** The whole card opens the details. */
export function TitleCard({ title, note, at, removeFrom, headingLevel = 3, plain, brief, wide }: Props) {
  const { lang, t } = useI18n();
  const actions = useLibraryActions();
  const inModal = useInModal();
  const href = at ? episodeHref(lang, title, at) : titlePath(lang, title);
  // Only the details open over this page. Another page starts at its top.
  const Go = at ? Link : TitleLink;
  const Heading = `h${headingLevel}` as "h2" | "h3";

  return (
    <article
      className="card zoom relative"
      // The details window grows out of the artwork that was chosen.
      onClickCapture={(event) => !at && setOrigin(event.currentTarget.firstElementChild!, title)}
    >
      <div className="relative">
        <div className="card-art rounded-poster">
          {wide ? (
            <div className="framed relative aspect-video overflow-hidden rounded-poster bg-raise">
              <TmdbImage kind="backdrop" path={title.backdrop ?? null} alt="" sizes="(min-width: 1024px) 23rem, 20rem" fallback={<div className="curtain absolute inset-0" />} />
            </div>
          ) : <Poster path={title.poster} title={title.title} sizes={POSTER_SIZES} />}
        </div>
        {!removeFrom && (
          <div className="card-save lights-down absolute end-0.5 top-0.5 z-10">
            <SaveButton title={title} list="watchlist" look="poster" />
          </div>
        )}
        {plain && (
          <Heading className="sr-only">{title.title}</Heading>
        )}
        {plain && <Go href={href} aria-label={title.title} className="absolute inset-0 rounded-poster" />}
      </div>
      {!plain && (
        <>
          <Heading className="mt-2.5 font-bold leading-snug">
            {/* The link covers the whole card; the save button sits above it. */}
            <Go dir="auto" href={href} replace={inModal} title={title.title} className="line-clamp-2 py-0.5 pointer-fine:line-clamp-1 pointer-fine:break-all after:absolute after:inset-0 after:rounded-poster">
              {title.title}
            </Go>
          </Heading>
          {!brief && <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-mute">
            <span>{title.year ?? t.common.unknownYear}</span>
            <Rating value={title.rating} lang={lang} t={t} />
            {title.type === "tv" && <span>{t.common.series}</span>}
          </p>}
        </>
      )}
      {note && <p className={plain ? "mt-2 font-semibold" : "mt-1 line-clamp-2 text-sm text-mute"}>{note}</p>}
      {removeFrom && (
        <button
          type="button"
          className="press relative z-10 mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-mute underline-offset-4 hover:text-snow hover:underline"
          aria-label={fmt({ favorites: t.actions.removeFavoriteOf, watchlist: t.actions.removeWatchlistOf, history: t.actions.removeHistoryOf }[removeFrom], { title: title.title })}
          onClick={() => actions.remove(removeFrom, toSaved(title))}
        >
          <Icon name="close" className="size-4" />
          {t.library.remove}
        </button>
      )}
    </article>
  );
}
