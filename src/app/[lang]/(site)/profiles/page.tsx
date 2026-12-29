import type { Metadata } from "next";
import { ChooseProfile } from "@/frontend/components/profiles/choose-profile";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/profiles">): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  // Personal to each browser, so there is nothing for search engines to index.
  return pageMetadata({ lang, path: "/profiles", title: t.profiles.choose, index: false });
}

export default function Page() {
  return <ChooseProfile />;
}
