import { Icon } from "@/frontend/components/ui/icons";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import type { TitleDetails } from "@/shared/types/title";

/**
 * A picture for each video. The stills come from TMDB: asking YouTube for thumbnails would contact it before
 * anyone presses play. They show the title, not a frame of that exact video.
 */
export const videoArt = ({ stills, backdrop }: Pick<TitleDetails, "stills" | "backdrop">, count: number): (string | null)[] => {
  const art = backdrop ? [backdrop, ...stills] : stills;
  return Array.from({ length: count }, (_, i) => art[i % art.length] ?? null);
};

/** Sits inside a `group` that is a link or a button. */
export function VideoStill({ path, sizes }: { path: string | null; sizes: string }) {
  return (
    <span className="lights-down framed relative block aspect-video overflow-hidden rounded-poster bg-raise">
      <TmdbImage kind="backdrop" path={path} alt="" sizes={sizes} className="opacity-85" fallback={<span className="curtain absolute inset-0" />} />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex size-12 items-center justify-center rounded-full border-2 border-snow bg-ink/50 transition-colors group-aria-pressed:border-accent group-aria-pressed:bg-accent"><Icon name="play" className="size-5" /></span>
      </span>
    </span>
  );
}
