import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { COLLECTION_SLUGS } from "@/shared/config/collections";
import { MOOD_IDS } from "@/shared/config/moods";
import { locales } from "@/shared/i18n/config";
import { siteUrl } from "@/shared/lib/metadata";
import { titlePath } from "@/shared/lib/paths";
import { getTrending } from "@/backend/tmdb/lists";

const PAGES = [
  "", "/movies", "/tv", "/anime", "/new", "/calendar", "/discover", "/trending", "/pick", "/gems", "/about", "/privacy", "/terms",
  ...COLLECTION_SLUGS.map((slug) => `/collection/${slug}`),
  ...MOOD_IDS.map((id) => `/moods/${id}`),
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = siteUrl();
  const pages = PAGES.flatMap((path) =>
    locales.map((lang) => ({
      url: `${base}/${lang}${path}`,
      alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${base}/${l}${path}`])) },
    })),
  );
  // This week's titles help search engines find the title pages. The sitemap works without them.
  const titles = await Promise.all(
    locales.map(async (lang) => (await getTrending(lang).catch(() => null))?.results.map((t) => ({ url: base + titlePath(lang, t) })) ?? []),
  );
  return [...pages, ...titles.flat()];
}
