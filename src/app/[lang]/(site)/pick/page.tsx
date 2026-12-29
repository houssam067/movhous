import type { Metadata } from "next";
import { Picker } from "@/frontend/components/discover/picker";
import { PageHeading } from "@/frontend/components/ui/page-heading";
import { pageI18n } from "@/frontend/lib/page";
import { load } from "@/frontend/lib/load";
import { pageMetadata } from "@/shared/lib/metadata";
import { getGenres } from "@/backend/tmdb/lists";

type Props = PageProps<"/[lang]/pick">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  return pageMetadata({ lang, path: "/pick", title: t.pick.title, description: t.home.pickText });
}

export default async function PickPage({ params }: Props) {
  const { lang, t } = await pageI18n(params);
  const loaded = await load(t, () => Promise.all([getGenres(lang, "movie"), getGenres(lang, "tv")]));
  if (!loaded.ok) return loaded.notice;
  const [movie, tv] = loaded.data;
  return (
    <div className="page-x page-width py-12">
      <PageHeading title={t.pick.title} text={t.pick.intro} />
      <Picker genres={{ movie, tv }} />
    </div>
  );
}
