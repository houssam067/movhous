import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PortraitFallback } from "@/frontend/components/title/cast-rail";
import { Biography } from "@/frontend/components/title/biography";
import { TitleGrid } from "@/frontend/components/title/title-grid";
import { TitleRail } from "@/frontend/components/title/title-rail";
import { button, quiet } from "@/frontend/components/ui/button";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { formatDate } from "@/shared/i18n/format";
import { pageI18n } from "@/frontend/lib/page";
import { toCard } from "@/shared/lib/card";
import { load } from "@/frontend/lib/load";
import { missingMetadata } from "@/frontend/lib/title-metadata";
import { pageMetadata } from "@/shared/lib/metadata";
import { parseId, personPath } from "@/shared/lib/paths";
import { imageSrc } from "@/shared/lib/tmdb-image";
import { getPerson } from "@/backend/tmdb/details";
import type { FilmographyEntry } from "@/shared/types/title";

type Props = PageProps<"/[lang]/person/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lang }, p] = await Promise.all([pageI18n(params), params]);
  const id = parseId(p.id);
  const person = id ? await getPerson(id, lang).catch(() => undefined) : null;
  if (person === null) return missingMetadata(lang);
  if (!person) return { robots: { index: false } };
  return pageMetadata({
    lang,
    path: personPath(lang, person).replace(`/${lang}`, ""),
    title: person.name,
    description: person.biography,
    image: person.profile ? imageSrc("profile", person.profile) : null,
  });
}

/** The first titles are shown at once; long filmographies open on request. */
const VISIBLE = 18;

export default async function PersonPage({ params }: Props) {
  const [{ lang, t }, p] = await Promise.all([pageI18n(params), params]);
  const id = parseId(p.id);
  if (!id) notFound();
  const loaded = await load(t, () => getPerson(id, lang));
  if (!loaded.ok) return loaded.notice;
  const person = loaded.data;
  if (!person) notFound();

  const facts: [string, string | null][] = [
    [t.person.knownFor, person.department ? (t.person.departments[person.department] ?? person.department) : null],
    [t.person.born, person.birthday && formatDate(lang, person.birthday)],
    [t.person.died, person.deathday && formatDate(lang, person.deathday)],
    [t.person.birthplace, person.birthplace],
  ];
  const sections: [string, FilmographyEntry[]][] = [[t.person.acting, person.acting], [t.person.directing, person.directing], [t.person.other, person.otherCrew]];
  // What the person is best known for comes first.
  if (person.department === "Directing") sections.unshift(...sections.splice(1, 1));
  const credits = sections.filter(([, list]) => list.length);
  const toItems = (list: FilmographyEntry[]) => list.map((entry) => ({ ...toCard(entry), note: entry.role }));

  return (
    <div className="py-10">
      <div className="page-x page-width grid gap-8 md:grid-cols-[minmax(12rem,19rem)_1fr] md:gap-12 short:grid-cols-[9rem_1fr] short:gap-8">
        <div className="framed relative aspect-2/3 w-44 overflow-hidden rounded-poster bg-raise md:w-full short:w-full">
          <TmdbImage kind="profile" path={person.profile} alt={person.name} sizes="(min-width: 768px) 19rem, 11rem" preload fallback={<PortraitFallback name={person.name} />} />
        </div>
        <div>
          <h1 dir="auto" className="type-title text-4xl sm:text-5xl lg:text-6xl">{person.name}</h1>
          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
            {facts.map(([label, value]) => value && (
              <div key={label}><dt className="text-sm text-mute">{label}</dt><dd className="font-semibold">{value}</dd></div>
            ))}
          </dl>
          <h2 className="type-title mb-3 mt-9 text-xl sm:text-2xl">{t.person.biography}</h2>
          {person.biographyIsFallback && <p className="mb-2 text-sm text-mute">{t.person.biographyFallback}</p>}
          <Biography text={person.biography || t.person.noBiography} lang={person.biographyIsFallback ? "en" : undefined} />
        </div>
      </div>
      {person.bestKnown.length > 3 && <div className="mt-14"><TitleRail title={t.person.bestKnown} text={t.person.bestKnownNote} titles={person.bestKnown.map(toCard)} /></div>}
      {credits.map(([label, list]) => (
        <section key={label} className="page-x page-width mt-14">
          <h2 className="type-title mb-5 text-xl sm:text-2xl">{label} <span className="text-mute">({list.length})</span></h2>
          <TitleGrid titles={toItems(list.slice(0, VISIBLE))} />
          {list.length > VISIBLE && (
            <details className="group mt-8">
              <summary className={button("ghost", "mb-8 list-none group-open:hidden")}>
                {t.common.viewAllOf.replace("{name}", label)}
              </summary>
              <TitleGrid titles={toItems(list.slice(VISIBLE))} />
            </details>
          )}
        </section>
      ))}
      {!credits.length && <div className="page-x page-width mt-14"><p className={quiet}>{t.person.noCredits}</p></div>}
    </div>
  );
}
