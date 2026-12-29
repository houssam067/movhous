import Link from "next/link";
import { Rail } from "@/frontend/components/ui/rail";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import type { Locale } from "@/shared/i18n/config";
import { personPath } from "@/shared/lib/paths";
import type { PersonCredit } from "@/shared/types/title";

export function PortraitFallback({ name }: { name: string }) {
  const initials = name.split(/\s+/).map((w) => w[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join("");
  return <span aria-hidden="true" className="type-title absolute inset-0 flex items-center justify-center bg-raise text-3xl text-mute">{initials}</span>;
}

export function CastRail({ title, cast, lang }: { title: string; cast: PersonCredit[]; lang: Locale }) {
  return (
    <Rail title={title}>
      {cast.map((person) => (
        <li key={person.id} className="w-32 shrink-0 snap-start sm:w-36">
          <Link href={personPath(lang, person)} className="zoom group block">
            <span className="framed relative block aspect-2/3 overflow-hidden rounded-poster bg-raise">
              <TmdbImage kind="profile" path={person.profile} alt="" sizes="9rem" fallback={<PortraitFallback name={person.name} />} />
            </span>
            <span dir="auto" className="mt-2 block font-bold leading-snug underline-offset-4 group-hover:underline">{person.name}</span>
            {person.role && <span dir="auto" className="mt-0.5 line-clamp-2 text-sm text-mute">{person.role}</span>}
          </Link>
        </li>
      ))}
    </Rail>
  );
}
