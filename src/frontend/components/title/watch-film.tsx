"use client";

import Link from "next/link";
import { button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { useWatchingOf } from "@/frontend/hooks/use-watching";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { watchPath } from "@/shared/lib/paths";
import { freeTitle, playableEpisodes } from "@/shared/lib/playback";
import type { MediaType } from "@/shared/types/title";

interface Props {
  title: { type: MediaType; id: number; title: string };
  className?: string;
  /** "play" is the white button on the homepage's large picture, with one short word. */
  look?: "watch" | "play";
}

/** Starts a film or series, or picks it up where it was left. */
export function WatchFilm({ title, className, look = "watch" }: Props) {
  const { lang, t } = useI18n();
  const kept = useWatchingOf(title);
  const free = freeTitle(title);
  const at = kept
    ? kept.episode
    : free?.type === "tv"
      ? playableEpisodes(free)[0]
      : title.type === "tv"
        ? { season: 1, episode: 1 }
        : null;
  const episode = at && fmt(t.rails.episode, { season: at.season, number: at.episode });
  const text = look === "play" && !kept ? t.film.play : episode
    ? fmt(kept ? t.film.resumeEpisode : t.film.watchFirst, { episode })
    : kept
      ? t.film.resume
      : t.film.watch;

  return (
    <Link href={watchPath(lang, title, at)} className={button(look === "play" ? "light" : "primary", className)}>
      <Icon name="play" />
      {text}
    </Link>
  );
}

/** The main button wherever a title is shown without its details: opens the watch player directly. */
export function WatchFirst(props: Props) {
  return <WatchFilm {...props} />;
}
