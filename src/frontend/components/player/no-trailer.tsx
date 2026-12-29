import { stageFrame } from "@/frontend/components/player/stage-cover";
import { Icon } from "@/frontend/components/ui/icons";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";

/** The stage of an episode without any official video: its picture, and a line that says so. */
export function NoTrailer({ picture, text, className = "" }: { picture: string | null; text: string; className?: string }) {
  return (
    <div className={`${stageFrame} ${className}`}>
      <TmdbImage kind="backdrop" path={picture} alt="" sizes="(min-width: 1100px) 70vw, 100vw" preload fallback={<div className="curtain absolute inset-0 opacity-50" />} />
      <p className="absolute inset-x-0 bottom-0 flex items-center gap-2.5 bg-ink/80 px-4 py-3 font-semibold sm:px-6"><Icon name="info" className="size-5 shrink-0" />{text}</p>
    </div>
  );
}
