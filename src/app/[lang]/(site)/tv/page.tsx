import type { Metadata } from "next";
import { BrowsePage } from "@/frontend/components/discover/browse-page";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";

type Props = PageProps<"/[lang]/tv">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/tv", title: t.nav.tv, description: t.discover.tvIntro });
}

export default async function Page({ params, searchParams }: Props) {
  const [{ lang, t }, query] = await Promise.all([pageI18n(params), searchParams]);
  return <BrowsePage type="tv" query={query} lang={lang} t={t} />;
}
