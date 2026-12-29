import type { Metadata } from "next";
import { getDictionary } from "@/shared/i18n";
import { locales, type Locale } from "@/shared/i18n/config";
import { tmdbImageUrl } from "./tmdb-image";

export function siteUrl(): string {
  const raw = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  return raw && URL.canParse(raw) ? raw : "http://localhost:3000";
}

interface PageMeta {
  lang: Locale;
  /** Path after the language, for example "/movies". */
  path: string;
  title?: string;
  description?: string;
  /** A TMDB image source such as "backdrop:/abc.jpg". */
  image?: string | null;
  index?: boolean;
}

export function pageMetadata({ lang, path, title, description, image, index = true }: PageMeta): Metadata {
  const t = getDictionary(lang);
  const text = (description || t.meta.description).slice(0, 200);
  const images = image
    ? [{ url: tmdbImageUrl(image, 1280), alt: title ?? t.meta.title }]
    : [{ url: "/og.png", width: 1200, height: 630, alt: t.meta.ogAlt }];
  return {
    title: title ?? { absolute: t.meta.title },
    description: text,
    alternates: {
      canonical: `/${lang}${path}`,
      languages: { ...Object.fromEntries(locales.map((l) => [l, `/${l}${path}`])), "x-default": `/en${path}` },
    },
    openGraph: { type: "website", siteName: "MOVhous", locale: { en: "en_US", ar: "ar_AR" }[lang], title: title ?? t.meta.title, description: text, url: `/${lang}${path}`, images },
    twitter: { card: "summary_large_image", title: title ?? t.meta.title, description: text, images },
    ...(index ? {} : { robots: { index: false, follow: true } }),
  };
}
