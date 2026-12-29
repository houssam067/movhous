import { TitleLink } from "@/frontend/components/title/title-link";
import Link from "next/link";
import { actionRow, button, compactAction } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { Rating } from "@/frontend/components/ui/rating";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { formatDate } from "@/shared/i18n/format";
import { toCard } from "@/shared/lib/card";
import { theaterPath, titlePath } from "@/shared/lib/paths";
import { getTitle } from "@/backend/tmdb/details";
import { getReadableLogo } from "@/backend/tmdb/logo";
import type { TitleSummary } from "@/shared/types/title";
import { LogoTitle } from "./logo-title";
import { SaveButton } from "./save-button";
import { WatchFirst } from "./watch-film";

/** One title across the full width. `reason` says why it is here. */
export async function Banner({ title, reason, top, showDate, brief, lang, t }: { title: TitleSummary; reason: string; top?: boolean; showDate?: boolean; /** One line of text, and only the two things to press. */ brief?: boolean; lang: Locale; t: Dictionary }) {
  // The logo comes with the details. The banner still works without them.
  const details = await getTitle(title.type, title.id, lang).catch(() => null);
  const logo = details && (await getReadableLogo(details.logos, title.backdrop));
  return (
    <section aria-label={title.title} className={`lights-down picture-edge relative isolate flex flex-col justify-end overflow-hidden ${top ? "-mt-(--header) min-h-[min(34rem,72svh)] pt-24 md:min-h-[max(28rem,66svh)] short:min-h-svh short:pt-18" : "min-h-104 md:min-h-[max(26rem,56svh)]"}`}>
      <div className="absolute inset-0 -z-10">
        <div className={`${top ? "scene-parallax hero-art" : ""} absolute inset-0`}>
        <TmdbImage kind="backdrop" path={title.backdrop} alt="" sizes="100vw" preload={top} className="object-[50%_20%]" fallback={<div className="curtain absolute inset-0 opacity-50" />} />
        </div>
        <div className="absolute inset-0 bg-linear-to-r rtl:bg-linear-to-l from-ink/90 via-ink/40 via-40% to-transparent to-75%" />
        <div className={`absolute inset-0 bg-linear-to-t from-ink via-ink/50 via-25% to-transparent max-md:via-ink/80 max-md:via-45% ${top ? "to-65% max-md:to-90%" : "to-60% max-md:to-90%"}`} />
        {!top && <div className="absolute inset-x-0 top-0 h-24 bg-linear-to-b from-ink to-transparent" />}
      </div>
      <div className="page-x page-width w-full pb-10 short:pb-6">
        <div className="relative isolate w-fit max-w-full max-sm:w-full">
        <div aria-hidden="true" className="word-shade absolute inset-0 -z-1" />
        <p className="font-bold">{reason}</p>
        <LogoTitle title={title.title} logo={logo} delay={150} first={top} className="mt-4" text={`line-clamp-3 max-w-4xl pb-1 ${title.title.length > 28 ? "text-3xl sm:text-4xl xl:text-5xl" : "text-4xl sm:text-5xl xl:text-6xl short:text-4xl"}`} />
        {!brief && <p className="mt-3 flex flex-wrap items-center gap-x-4 font-semibold">
          {showDate && title.date ? <span>{formatDate(lang, title.date)}</span> : <><Rating value={title.rating} lang={lang} t={t} />{title.year && <span>{title.year}</span>}</>}
        </p>}
        <p className={`${brief ? "mt-4" : "mt-3"} max-w-[58ch] text-pretty text-snow/90 md:text-lg md:leading-normal short:line-clamp-2 short:text-base ${brief ? "line-clamp-2 sm:line-clamp-1" : "line-clamp-3 short:line-clamp-2"}`}>{(brief && details?.tagline) || title.overview}</p>
        <div className={`mt-5 ${actionRow}`}>
          <WatchFirst title={{ type: title.type, id: title.id, title: title.title }} />
          <Link href={theaterPath(lang, title)} className={button("ghost")}><Icon name="play" />{t.actions.trailer}</Link>
          {!brief && <><SaveButton title={toCard(title)} list="watchlist" look="ghost" compact />
          <TitleLink href={titlePath(lang, title)} className={button("ghost", compactAction)}><Icon name="info" /><span className="label">{t.actions.moreDetails}</span></TitleLink></>}
        </div>
        </div>
      </div>
    </section>
  );
}
