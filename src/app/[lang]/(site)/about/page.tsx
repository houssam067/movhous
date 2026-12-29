import type { Metadata } from "next";
import Link from "next/link";
import { sectionTitle } from "@/frontend/components/ui/button";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";

type Props = PageProps<"/[lang]/about">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/about", title: t.about.title, description: t.about.intro });
}

export default async function AboutPage({ params }: Props) {
  const { lang, t } = await pageI18n(params);
  return (
    <div className="page-x page-width py-12">
      <PageHeading title={t.about.title} text={t.about.intro} />
      <div className="mt-12 text-lg [&>section]:grid [&>section]:gap-x-12 [&>section]:gap-y-3 [&>section]:border-t [&>section]:border-line [&>section]:py-8 lg:[&>section]:grid-cols-[minmax(16rem,1fr)_2fr]">
        <section>
          <h2 className={sectionTitle}>{t.about.dataTitle}</h2>
          <div className="max-w-[70ch]">
          <p>{t.about.dataText}</p>
          <p className="mt-4 font-semibold">{t.footer.attribution}</p>
          <p className="mt-2"><a href="https://www.themoviedb.org" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-semibold text-snow underline underline-offset-4">{t.footer.tmdbLink}</a></p>
          </div>
        </section>
        <section>
          <h2 className={sectionTitle}>{t.about.privacyTitle}</h2>
          <div className="max-w-[70ch]">
          <p>{t.about.privacyText}</p>
          <p className="mt-2"><Link href={`/${lang}/privacy`} className="inline-flex min-h-11 items-center font-semibold text-snow underline underline-offset-4">{t.about.privacyMore}</Link></p>
          </div>
        </section>
      </div>
    </div>
  );
}
