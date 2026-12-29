import type { Metadata } from "next";
import { CreateProfile } from "@/frontend/components/profiles/create-profile";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/profiles/new">): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  // Personal to each browser, so there is nothing for search engines to index.
  return pageMetadata({ lang, path: "/profiles/new", title: t.profiles.create, index: false });
}

export default function Page() {
  return <CreateProfile />;
}
