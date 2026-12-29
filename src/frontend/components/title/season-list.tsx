import Link from "next/link";
import { Poster } from "@/frontend/components/ui/poster";
import { Rail } from "@/frontend/components/ui/rail";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { plural } from "@/shared/i18n/format";
import { episodeHref } from "@/shared/lib/episode-href";
import { titlePath } from "@/shared/lib/paths";
import type { TitleDetails } from "@/shared/types/title";

/** A press on a season opens its first episode, with the list of the season beside it. One without episodes has only its own page. */
export function SeasonRail({ title, lang, t }: { title: TitleDetails; lang: Locale; t: Dictionary }) {
  return (
    <Rail title={t.title.seasons}>
      {title.seasons.map((season) => {
        const name = season.name || `${t.title.season} ${season.number}`;
        return (
          <li key={season.number} className="w-36 shrink-0 snap-start sm:w-44">
            <Link href={season.episodeCount > 0 ? episodeHref(lang, title, { season: season.number, episode: 1 }) : `${titlePath(lang, title)}/season/${season.number}`} className="zoom group block">
              <span className="block"><Poster path={season.poster} title={name} sizes="11rem" /></span>
              <span className="mt-2 block font-bold leading-snug underline-offset-4 group-hover:underline">{name}</span>
              <span className="text-sm text-mute">
                {plural(lang, season.episodeCount, t.title.episodes)}{season.year ? ` (${season.year})` : ""}
              </span>
            </Link>
          </li>
        );
      })}
    </Rail>
  );
}
