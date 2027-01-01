import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageI18n } from "@/frontend/lib/page";
import { missingMetadata } from "@/frontend/lib/title-metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/[...rest]">): Promise<Metadata> {
  return missingMetadata((await pageI18n(params)).lang);
}

/** Unknown addresses get the site's own "not found" page. */
export default function UnknownPage() {
  notFound();
}
