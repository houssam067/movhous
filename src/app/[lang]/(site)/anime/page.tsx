import type { Metadata } from "next";
import { BrowsePage } from "@/frontend/components/discover/browse-page";
import { pageI18n } from "@/frontend/lib/page";
import { first } from "@/shared/lib/filters";
import { pageMetadata } from "@/shared/lib/metadata";

type Props = PageProps<"/[lang]/anime">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/anime", title: t.nav.anime, description: t.discover.animeIntro });
}

export default async function Page({ params, searchParams }: Props) {
  const [{ lang, t }, query] = await Promise.all([pageI18n(params), searchParams]);
  return <BrowsePage anime type={first(query.type) === "movie" ? "movie" : "tv"} query={query} lang={lang} t={t} />;
}