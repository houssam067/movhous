import { Suspense, useId } from "react";
import { quiet, sectionTitle } from "@/frontend/components/ui/button";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { freeTitle, playableEpisodes, type EpisodeRef } from "@/shared/lib/playback";
import { getSeason } from "@/backend/tmdb/details";
import type { TitleDetails } from "@/shared/types/title";
import { EpisodePanel } from "./episode-panel";

interface Props { title: TitleDetails; lang: Locale; t: Dictionary }

async function FirstSeason({ title, lang, t }: Props) {
  // Specials are season 0 on TMDB and go last.
  const seasons = [...title.seasons].sort((a, b) => (a.number || Infinity) - (b.number || Infinity));
  if (!seasons.length) return <p className={quiet}>{t.title.noEpisodes}</p>;

  const free = freeTitle({ type: "tv", id: title.id });
  const freeRefs = free?.type === "tv" ? playableEpisodes(free) : [];
  const first = seasons.find((s) => s.number === freeRefs[0]?.season) ?? seasons[0];
  // The rest of the page does not depend on this. The browser can ask again.
  const season = await getSeason(title.id, first.number, lang).catch(() => null);

  // For non-free shows/anime, include every known season/episode as playable
  // so clicking any episode routes to /watch/tv/... and uses the catalog APIs.
  const playable: EpisodeRef[] = free
    ? freeRefs
    : seasons.flatMap((s) => {
      const count = s.number === first.number && season?.episodes?.length
        ? Math.max(s.episodeCount, ...season.episodes.map((e) => e.number))
        : s.episodeCount;
      return Array.from({ length: Math.max(0, count) }, (_, i) => ({
        season: s.number,
        episode: i + 1,
      }));
    });

  return (
    <EpisodePanel
      series={{ type: "tv", id: title.id, title: title.title }}
      seasons={seasons.map((s) => ({ number: s.number, name: s.name || `${t.title.season} ${s.number}`, count: s.episodeCount }))}
      first={first.number}
      episodes={season?.episodes ?? null}
      playable={playable}
    />
  );
}

/** Every series has this section, on its page and in the details window. */
export function Episodes(props: Props) {
  // The page under the details window can have a list of its own.
  const id = useId();
  return (
    <section aria-labelledby={id} className="page-x page-width">
      <h2 id={id} className={`${sectionTitle} mb-4`}>{props.t.title.episodesLabel}</h2>
      <Suspense fallback={<p role="status" className={quiet}>{props.t.common.loading}</p>}><FirstSeason {...props} /></Suspense>
    </section>
  );
}