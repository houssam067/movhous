import Link from "next/link";
import { PortraitFallback } from "@/frontend/components/title/cast-rail";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { fmt } from "@/shared/i18n/format";
import { personPath } from "@/shared/lib/paths";
import type { PersonSummary } from "@/shared/types/title";

export function PersonCard({ person, lang, t }: { person: PersonSummary; lang: Locale; t: Dictionary }) {
  return (
    <Link href={personPath(lang, person)} className="zoom group block">
      <span className="framed relative block aspect-2/3 overflow-hidden rounded-poster bg-raise">
        <TmdbImage kind="profile" path={person.profile} alt="" sizes="(min-width: 1024px) 13rem, 46vw" fallback={<PortraitFallback name={person.name} />} />
      </span>
      <h2 dir="auto" className="mt-3 font-bold leading-snug underline-offset-4 group-hover:underline">{person.name}</h2>
      <p className="mt-1 text-sm text-mute">
        {[t.search.person, t.person.departments[person.department]].filter(Boolean).join(t.common.comma)}
      </p>
      {person.knownFor.length > 0 && <p className="mt-1 line-clamp-2 text-sm text-mute">{fmt(t.search.knownFor, { titles: person.knownFor.join(t.common.comma) })}</p>}
    </Link>
  );
}
