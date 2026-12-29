import type { Metadata } from "next";
import { sectionTitle } from "@/frontend/components/ui/button";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";

type Props = PageProps<"/[lang]/privacy">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/privacy", title: t.privacy.title, description: t.privacy.intro });
}

/** What the code does with data. Whoever changes that changes src/shared/i18n/en.ts and ar.ts too. */
export default async function PrivacyPage({ params }: Props) {
  const { t } = await pageI18n(params);
  // Set by whoever runs the site: an email address, or the address of a contact page.
  const contact = process.env.PRIVACY_CONTACT?.trim();
  const href = contact && (/^https:\/\//.test(contact) ? contact : /^[^\s@]+@[^\s@]+$/.test(contact) ? `mailto:${contact}` : null);
  return (
    <div className="page-x page-width py-12">
      <PageHeading title={t.privacy.title} text={t.privacy.intro} />
      <div className="mt-12 text-lg [&>section]:grid [&>section]:gap-x-12 [&>section]:gap-y-3 [&>section]:border-t [&>section]:border-line [&>section]:py-8 lg:[&>section]:grid-cols-[minmax(16rem,1fr)_2fr]">
        {t.privacy.sections.map(({ title, text }) => (
          <section key={title}>
            <h2 className={sectionTitle}>{title}</h2>
            <div className="max-w-[70ch] space-y-4">{text.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
          </section>
        ))}
        <section>
          <h2 className={sectionTitle}>{t.privacy.contactTitle}</h2>
          <p className="max-w-[70ch] [overflow-wrap:anywhere]">
            {contact ? <>{t.privacy.contactText} {href ? <a href={href} className="font-semibold text-snow underline underline-offset-4">{contact}</a> : contact}</> : t.privacy.contactMissing}
          </p>
        </section>
      </div>
    </div>
  );
}
