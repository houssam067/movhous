import { Suspense } from "react";
import { quiet, sectionTitle } from "@/frontend/components/ui/button";
import { Skeleton } from "@/frontend/components/ui/skeleton";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { linesOf } from "@/shared/lib/ratings";
import { getRatings } from "@/backend/tmdb/ratings";
import { isTmdbError } from "@/backend/tmdb/errors";
import type { TitleDetails } from "@/shared/types/title";
import { RatingsGrid } from "./ratings-grid";
import { cell, corner, head, mapRow, range, scroller, SEASONS_SHOWN, square } from "./ratings-look";

interface Props { title: TitleDetails; lang: Locale; t: Dictionary }

const HEADING = "ratings-heading";

function Section({ t, children }: { t: Dictionary; children: React.ReactNode }) {
  return (
    <section aria-labelledby={HEADING} className="page-x page-width">
      <h2 id={HEADING} className={`${sectionTitle} mb-4`}>{t.ratings.heading}</h2>
      {children}
    </section>
  );
}

const Missing = ({ t }: { t: Dictionary }) => <Section t={t}><p className={quiet}>{t.ratings.missing}</p></Section>;

async function Loaded({ title, lang, t }: Props) {
  let map;
  try {
    map = await getRatings(title.id, lang);
  } catch (error) {
    if (!isTmdbError(error)) throw error;
    console.warn(`[tmdb] ${error.kind}: ${error.message}`);
    // The rest of the page does not depend on this. The browser can ask again.
    return <Section t={t}><RatingsGrid series={{ id: title.id, title: title.title }} heading={HEADING} first={null} /></Section>;
  }
  if (!map) return <Missing t={t} />;
  // Some series have thousands of episodes, so the browser gets the first seasons and asks for the others.
  return <Section t={t}><RatingsGrid series={{ id: title.id, title: title.title }} heading={HEADING} first={{ ...map, seasons: map.seasons.slice(0, SEASONS_SHOWN) }} /></Section>;
}

/** The lines and columns that are coming, from the number of episodes TMDB gives for each season. */
function MapSkeleton({ title, t }: Omit<Props, "lang">) {
  const seasons = title.seasons.filter((s) => s.number > 0 && s.episodeCount > 0).sort((a, b) => a.number - b.number);
  const { columns, lines } = linesOf(seasons.slice(0, SEASONS_SHOWN).map((s) => ({ number: s.number, episodes: Array.from({ length: s.episodeCount }, (_, i) => ({ number: i + 1 })) })));
  return (
    <div role="status" className="beam">
      <span className="sr-only">{t.common.loading}</span>
      <Skeleton className="mb-4 h-6 w-full max-w-xl" />
      <Skeleton className="mb-5 h-5 w-full max-w-2xl" />
      <div className={scroller}>
        <table aria-hidden="true" className="border-separate border-spacing-0">
          <thead><tr><td className={`${head} ${corner}`}>&nbsp;</td></tr></thead>
          <tbody>
            {lines.map((line, i) => (
              <tr key={i} className={mapRow(line.first && i > 0 && columns === null)}>
                <td className={corner}>{line.first && <Skeleton className="h-4 w-16 sm:w-28" />}</td>
                {columns === null && <td className={range} />}
                {line.cells.map((episode, at) => <td key={at} className={cell}>{episode && <div className={`${square} bg-raise`} />}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** The rating of every episode, one line for each season. A note when TMDB has none, or almost none. */
export function EpisodeRatings(props: Props) {
  if (!props.title.seasons.some((s) => s.number > 0 && s.episodeCount > 0)) return <Missing t={props.t} />;
  return <Suspense fallback={<Section t={props.t}><MapSkeleton title={props.title} t={props.t} /></Section>}><Loaded {...props} /></Suspense>;
}
