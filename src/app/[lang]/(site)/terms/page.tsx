import type { Metadata } from "next";
import { sectionTitle } from "@/frontend/components/ui/button";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";

type Props = PageProps<"/[lang]/terms">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/terms", title: t.terms.title, description: t.terms.intro });
}

export default async function TermsPage({ params }: Props) {
  const { t } = await pageI18n(params);
  return (
    <div className="page-x page-width py-12">
      <PageHeading title={t.terms.title} text={t.terms.intro} />
      <div className="mt-12 text-lg [&>section]:grid [&>section]:gap-x-12 [&>section]:gap-y-3 [&>section]:border-t [&>section]:border-line [&>section]:py-8 lg:[&>section]:grid-cols-[minmax(16rem,1fr)_2fr]">
        {t.terms.sections.map(({ title, text }) => (
          <section key={title}>
            <h2 className={sectionTitle}>{title}</h2>
            <div className="max-w-[70ch] space-y-4">{text.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
