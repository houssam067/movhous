import type { Metadata } from "next";
import { TitlePage } from "@/frontend/components/title/title-page";
import { pageI18n } from "@/frontend/lib/page";
import { titlePath } from "@/shared/lib/paths";
import { titleMetadata } from "@/frontend/lib/title-metadata";

type Props = PageProps<"/[lang]/tv/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lang }, { id }] = await Promise.all([pageI18n(params), params]);
  return titleMetadata("tv", id, lang, (title) => ({ path: titlePath(lang, title) }));
}

export default async function Page({ params }: Props) {
  const [{ lang, t }, { id }] = await Promise.all([pageI18n(params), params]);
  return <TitlePage type="tv" param={id} lang={lang} t={t} />;
}
