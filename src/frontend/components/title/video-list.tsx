import Link from "next/link";
import { quiet } from "@/frontend/components/ui/button";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { theaterPath } from "@/shared/lib/paths";
import type { TitleDetails } from "@/shared/types/title";
import { videoArt, VideoStill } from "./video-still";

const VISIBLE = 6;

export function VideoList({ title, lang, t }: { title: TitleDetails; lang: Locale; t: Dictionary }) {
  const art = videoArt(title, VISIBLE);
  return (
    <section aria-labelledby="videos-heading" className="page-x page-width">
      <h2 id="videos-heading" className="type-title mb-4 text-xl sm:text-2xl">{t.title.videos}</h2>
      {title.videos.length ? (
        <ul className="grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {title.videos.slice(0, VISIBLE).map((video, i) => (
            <li key={video.key}>
              <Link href={theaterPath(lang, title, video.key)} className="zoom group block">
                <VideoStill path={art[i]} sizes="(min-width: 1024px) 28rem, (min-width: 640px) 50vw, 100vw" />
                <span dir="auto" className="mt-2.5 line-clamp-2 font-bold leading-snug" lang={video.language || undefined}>{video.name}</span>
                <span className="mt-0.5 block text-sm text-mute">
                  {t.theater.kinds[video.kind]}{video.official && `${t.common.comma}${t.theater.official.toLowerCase()}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={quiet}>{t.title.noVideos}</p>
      )}
    </section>
  );
}
