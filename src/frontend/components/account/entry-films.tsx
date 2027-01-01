"use client";

import { useEffect, useState } from "react";
import { iconButton } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { useMediaQuery } from "@/frontend/hooks/use-media-query";
import { useI18n } from "@/frontend/i18n/provider";

export interface EntryFilm { path: string; title: string }

const FILM_MS = 6000;

/** Today's films take turns. Nothing moves while someone writes, or once it was stopped. */
export function useEntryFilms(films: EntryFilm[], writing: boolean) {
  const still = useMediaQuery("(prefers-reduced-motion: reduce)", true);
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState(false);
  const can = films.length > 1 && !still;
  const running = can && !stopped && !writing;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => !document.hidden && setIndex((i) => (i + 1) % films.length), FILM_MS);
    return () => clearInterval(timer);
  }, [running, films.length]);
  return { films, index, can, stopped, running, toggle: () => setStopped((s) => !s) };
}
type Show = ReturnType<typeof useEntryFilms>;

/** The film at the side of the form, or above it on phones, which melts into the page. Without films there is a curtain. */
export function EntryScreen({ show }: { show: Show }) {
  const { t } = useI18n();
  const { films, index, can, stopped, running, toggle } = show;
  // The film that goes, the one that is shown, and the one that comes, which loads unseen.
  const near = [index, (index + 1) % films.length, (index - 1 + films.length) % films.length];
  return (
    // Beside the form it is as high as the window and stays in place, however long the form gets.
    <div className="absolute inset-x-0 top-0 lg:bottom-0 lg:end-auto lg:w-[calc(50%-12.5rem)]">
      <div className="relative h-72 lg:sticky lg:top-0 lg:h-svh">
      <div aria-hidden="true" className={`absolute inset-0 overflow-hidden ${running ? "" : "hero-stopped"}`}>
        {!films.length && <div className="curtain absolute inset-0" />}
        {films.map(({ path }, i) => near.includes(i) && (
          <div key={path} className={`entry-film absolute inset-0 ${i === index ? "" : "opacity-0"}`}>
            <div className="hero-drift absolute inset-0"><TmdbImage kind="backdrop" path={path} alt="" sizes="(min-width: 64rem) 60vw, 100vw" preload={i === 0} fallback={null} /></div>
          </div>
        ))}
        <div className="entry-shade absolute inset-0" />
      </div>
      <div className="absolute end-3 top-4 z-10 flex max-w-[80%] items-center gap-1 sm:end-6 sm:top-6 lg:bottom-5 lg:end-auto lg:start-5 lg:top-auto">
        {can && <button type="button" className={iconButton} aria-label={stopped ? t.hero.play : t.hero.pause} onClick={toggle}><Icon name={stopped ? "play" : "pause"} className="size-4" /></button>}
        {films[index] && <p key={index} dir="auto" className="focus-in word-shade truncate max-lg:hidden text-sm font-semibold text-snow/90">{films[index].title}</p>}
      </div>
      </div>
    </div>
  );
}
