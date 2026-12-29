import { notFound } from "next/navigation";
import { EpisodeStage } from "@/frontend/components/player/episode-stage";
import { RecordView } from "@/frontend/components/title/record-view";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { toCard } from "@/shared/lib/card";
import { load } from "@/frontend/lib/load";
import { freeTitle, playableEpisodes, type EpisodeRef } from "@/shared/lib/playback";
import { getTheaterEpisode } from "@/backend/tmdb/theater";
import type { TitleDetails } from "@/shared/types/title";

interface Props { series: TitleDetails; at: EpisodeRef; requested?: string; lang: Locale; t: Dictionary }

/**
 * The theater for one episode that is not in `config/films.ts`. It shows only official videos: the episode's own, then
 * the trailers of its season, then those of the series, and always says which of these it is.
 */
export async function EpisodeTheater({ series, at, requested, lang, t }: Props) {
  const loaded = await load(t, () => getTheaterEpisode(series, at, lang));
  if (!loaded.ok) return <main id="content">{loaded.notice}</main>;
  if (!loaded.data) notFound();
  const card = { ...toCard(series), type: "tv" as const };
  const free = freeTitle(series);
  return (
    <main id="content" tabIndex={-1} className="relative isolate pb-20 outline-none">
      <div aria-hidden="true" className="house-light absolute inset-x-0 -top-(--header) -z-10 h-[min(64rem,120svh)] overflow-hidden">
        <TmdbImage kind="backdrop" path={series.backdrop} alt="" sizes="30vw" className="scale-125 blur-3xl" fallback={null} />
        <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/40 to-ink/60" />
      </div>
      <RecordView title={card} />
      <EpisodeStage
        card={card}
        series={{
          company: series.companies[0] ?? null,
          backdrop: series.backdrop,
          watch: series.watch,
          seasons: series.seasons.map((s) => ({ number: s.number, name: s.name || `${t.title.season} ${s.number}`, count: s.episodeCount })),
        }}
        playable={free?.type === "tv" ? playableEpisodes(free) : []}
        first={loaded.data}
        requested={requested}
      />
    </main>
  );
}
