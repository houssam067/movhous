import Link from "next/link";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";

interface Props {
  name: string;
  /** A photo from a film of this mood. */
  photo?: string;
  text?: string;
  href: string;
  current?: boolean;
  /** Twice as wide, as tall as the others. */
  wide?: boolean;
}

/** A mood: its name on a photo that is dark enough to read white letters on, whatever it shows. */
export function MoodTile({ name, photo, text, href, current, wide }: Props) {
  return (
    <Link href={href} aria-current={current ? "page" : undefined} className="zoom group block">
      <span className={`lights-down framed relative block overflow-hidden rounded-poster bg-raise ring-accent group-aria-[current=page]:ring-3 ${wide ? "" : "aspect-3/2"}`}>
        {/* Half its width less the gap between tiles: the size of a normal tile, which gives the height. */}
        {wide && <span className="block aspect-3/2 w-[calc((100%-1rem)/2)] lg:w-[calc((100%-1.5rem)/2)]" />}
        <TmdbImage kind="backdrop" path={photo ?? null} alt="" sizes={wide ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"} className="object-[50%_25%]" fallback={null} />
        <span className="absolute inset-0 bg-ink/60" />
        <span className={`type-title absolute inset-x-3 bottom-3 text-balance text-snow sm:inset-x-4 sm:bottom-4 ${wide ? "text-2xl sm:text-3xl" : "text-base lg:text-lg"}`}>{name}</span>
      </span>
      {text && <span className="mt-2.5 block text-sm text-mute">{text}</span>}
    </Link>
  );
}
