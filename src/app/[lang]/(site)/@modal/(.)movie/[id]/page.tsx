import type { Metadata } from "next";
import { TitleModalContent } from "@/frontend/components/title/title-modal-content";
import { pageI18n } from "@/frontend/lib/page";
import { titlePath } from "@/shared/lib/paths";
import { titleMetadata } from "@/frontend/lib/title-metadata";

interface Props {
  params: Promise<{ lang: string; id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lang }, { id }] = await Promise.all([pageI18n(params), params]);
  return titleMetadata("movie", id, lang, (title) => ({ path: titlePath(lang, title) }));
}

/** A link inside the site opens the details in a window. Loading the same address directly gives the full page. */
export default async function Page({ params }: Props) {
  const [{ lang, t }, { id }] = await Promise.all([pageI18n(params), params]);
  return <TitleModalContent type="movie" param={id} lang={lang} t={t} />;
}
