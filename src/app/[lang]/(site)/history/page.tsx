import type { Metadata } from "next";
import { LibraryPage } from "@/frontend/components/library/library-page";
import { pageI18n } from "@/frontend/lib/page";
import { pageMetadata } from "@/shared/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/history">): Promise<Metadata> {
  const { lang, t } = await pageI18n(params);
  // Personal to each browser, so there is nothing for search engines to index.
  return pageMetadata({ lang, path: "/history", title: t.nav.history, index: false });
}

export default function Page() {
  return <LibraryPage list="history" />;
}
