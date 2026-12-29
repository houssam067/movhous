"use client";

import Link from "next/link";
import { Icon } from "@/frontend/components/ui/icons";
import { Rail } from "@/frontend/components/ui/rail";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { removeProgress, useProgress } from "@/frontend/hooks/use-progress";
import { fmt, formatClock } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { theaterPath } from "@/shared/lib/paths";

/** Trailers someone left before the end. The row only exists when there are any. */
export function ContinueWatching() {
  const { lang, t } = useI18n();
  const list = useProgress();
  if (!list.length) return null;

  return (
    <Rail title={t.resume.title}>
      {list.map(({ title, video, videoName, time, duration }) => {
        const percent = Math.round((time / duration) * 100);
        return (
          <li key={`${title.type}-${title.id}`} className="zoom group relative w-[72vw] max-w-80 shrink-0 snap-start sm:w-80 sm:max-w-none">
            <Link href={theaterPath(lang, title, video)} aria-label={fmt(t.resume.resumeOf, { title: title.title, video: videoName })} className="block">
              <span className="lights-down framed relative block aspect-video overflow-hidden rounded-poster bg-raise">
                <TmdbImage kind="backdrop" path={title.backdrop ?? null} alt="" sizes="20rem" fallback={<span className="curtain absolute inset-0" />} />
                <span className="absolute inset-0 bg-linear-to-t from-ink/70 to-transparent" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex size-13 items-center justify-center rounded-full border-2 border-snow bg-ink/50"><Icon name="play" className="size-6" /></span>
                </span>
                <span role="progressbar" aria-label={fmt(t.resume.progress, { percent })} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="absolute inset-x-0 bottom-0 h-1 bg-snow/30">
                  <span className="block h-full bg-accent" style={{ width: `${percent}%` }} />
                </span>
              </span>
              <span dir="auto" className="mt-2 block truncate pe-10 font-bold">{title.title}</span>
              <span className="block text-sm text-mute">{fmt(t.resume.left, { time: formatClock(duration - time) })}</span>
            </Link>
            <button
              type="button"
              aria-label={fmt(t.resume.removeOf, { title: title.title })}
              onClick={() => removeProgress(title)}
              className="absolute bottom-0 end-0 inline-flex size-11 items-center justify-center rounded-full text-mute hover:bg-raise hover:text-snow"
            >
              <Icon name="close" />
            </button>
          </li>
        );
      })}
    </Rail>
  );
}
