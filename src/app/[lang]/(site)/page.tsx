import type { Metadata } from "next";
import { Suspense } from "react";
import { ContinueFilms } from "@/frontend/components/home/continue-films";
import { BecauseYouAdded } from "@/frontend/components/home/because-you-added";
import { ContinueWatching } from "@/frontend/components/home/continue-watching";
import { Hero, HeroSkeleton, type HeroSlide } from "@/frontend/components/home/hero";
import { RailSection } from "@/frontend/components/home/rail-section";
import { TopTenSection } from "@/frontend/components/home/top-ten-section";
import { Banner } from "@/frontend/components/title/banner";
import { homeRails } from "@/frontend/config/rails";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { pageI18n } from "@/frontend/lib/page";
import { toCard } from "@/shared/lib/card";
import { load } from "@/frontend/lib/load";
import { distinctRows } from "@/frontend/lib/rows";
import { pageMetadata } from "@/shared/lib/metadata";
import { getTitle } from "@/backend/tmdb/details";
import { getFeatured, getSpotlight } from "@/backend/tmdb/leads";
import { getReadableLogo } from "@/backend/tmdb/logo";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await pageI18n(params);
  return pageMetadata({ lang, path: "" });
}

async function getHeroSlides(lang: Locale): Promise<HeroSlide[]> {
  const featured = await getFeatured(lang);
  return Promise.all(
    featured.map(async (title) => {
      // The plain poster, the logo and the trailers come from the details. A slide still works without them.
      const details = await getTitle(title.type, title.id, lang).catch(() => null);
      return {
        ...toCard(title),
        overview: title.overview,
        backdrop: title.backdrop!,
        tallArt: details?.plainPoster ?? null,
        place: title.place,
        hd: details?.videos.some((video) => video.hd) ?? false,
        logo: details ? await getReadableLogo(details.logos, title.backdrop!) : null,
      };
    }),
  );
}

async function HomeContent({ lang, t }: { lang: Locale; t: Dictionary }) {
  const hero = await load(t, () => getHeroSlides(lang));
  // Without working credentials every section would fail the same way, so one message replaces them all.
  if (!hero.ok && hero.credentials) return hero.notice;

  const [featured, spotlight] = await Promise.all([getFeatured(lang).catch(() => []), getSpotlight(lang).catch(() => null)]);
  const rows = distinctRows([...homeRails.first, ...homeRails.second], lang, spotlight ? [...featured, spotlight] : featured);
  const row = (r: (typeof rows)[number]) => <RailSection key={r.rail.id} row={r} lang={lang} t={t} />;

  return (
    <>
      <h1 className="sr-only">{t.home.heading}</h1>
      {!hero.ok ? hero.notice : hero.data.length > 0 && <Hero slides={hero.data} />}
      <div className="relative mt-4 space-y-9 lg:space-y-11">
        <TopTenSection type="movie" lang={lang} t={t} />
        <TopTenSection type="tv" lang={lang} t={t} />
        <ContinueFilms />
        <ContinueWatching />
        {rows.slice(0, homeRails.first.length).map(row)}
        <BecauseYouAdded />
        {spotlight && <Banner brief title={spotlight} reason={t.home.spotlight} lang={lang} t={t} />}
        {rows.slice(homeRails.first.length).map(row)}
      </div>
    </>
  );
}

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang, t } = await pageI18n(params);
  return (
    <Suspense fallback={<HeroSkeleton label={t.common.loading} />}>
      <HomeContent lang={lang} t={t} />
    </Suspense>
  );
}
