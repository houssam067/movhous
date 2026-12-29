import Link from "next/link";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { personPath } from "@/shared/lib/paths";
import type { TitleDetails } from "@/shared/types/title";

/** The crew set like the credit block at the foot of a film poster. */
export function BillingBlock({ title, lang, t }: { title: TitleDetails; lang: Locale; t: Dictionary }) {
  const leadIds = new Set(title.leads.map((p) => p.id));
  const groups = new Map<string, TitleDetails["crew"]>();
  if (title.leads.length) groups.set(title.type === "movie" ? t.title.director : t.title.creator, title.leads);
  for (const person of title.crew) {
    // Directors already lead the block.
    const role = person.role.split(", ").filter((job) => !(job === "Director" && leadIds.has(person.id))).map((job) => t.title.jobs[job] ?? job).join(t.common.comma);
    if (role) groups.set(role, [...(groups.get(role) ?? []), person]);
  }
  if (!groups.size && !title.companies.length) return null;

  return (
    <section aria-labelledby="crew-heading" className="page-x page-width text-center">
      <h2 id="crew-heading" className="sr-only">{t.title.crew}</h2>
      <dl className="type-credits mx-auto max-w-5xl text-balance text-2xl leading-tight pointer-coarse:leading-normal text-mute sm:text-3xl">
        {[...groups].map(([role, people]) => (
          <div key={role} className="mx-3 inline">
            <dt className="inline text-[0.7em]">{role} </dt>
            {people.map((person, i) => (
              <dd key={person.id} className="inline font-bold text-snow">
                <Link href={personPath(lang, person)} className="py-2 pointer-coarse:py-2.5 underline-offset-4 hover:underline"><bdi>{person.name}</bdi></Link>
                {i < people.length - 1 && ", "}
              </dd>
            ))}{" "}
          </div>
        ))}
        {title.companies.length > 0 && (
          <div className="mt-3 text-[0.7em]">
            <dt className="inline">{t.title.companies} </dt>
            <dd className="inline text-snow">{title.companies.join(t.common.comma)}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
