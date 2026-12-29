import type { Metadata } from "next";
import { ForYou } from "@/frontend/components/library/for-you";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/for-you">): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  // Made in each browser from its own lists, so there is nothing for search engines to index.
  return pageMetadata({ lang, path: "/for-you", title: t.forYou.title, index: false });
}

export default function Page() {
  return <ForYou />;
}
