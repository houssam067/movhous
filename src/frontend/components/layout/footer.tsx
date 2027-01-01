import Link from "next/link";
import { Logo } from "@/frontend/components/brand/logo";
import type { Dictionary } from "@/shared/i18n";
import { fmt } from "@/shared/i18n/format";
import type { Locale } from "@/shared/i18n/config";
import { personalNav, primaryNav } from "./nav-links";

export function Footer({ lang, t }: { lang: Locale; t: Dictionary }) {
  const link = "inline-flex min-h-10 pointer-coarse:min-h-11 items-center text-mute underline-offset-4 transition-colors hover:text-snow hover:underline";
  return (
    <footer className="mt-20 bg-pit max-md:pb-[calc(3.75rem+env(safe-area-inset-bottom))]">
      <div className="page-x page-width">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-12 md:grid-cols-[2fr_1fr_1fr] md:py-14">
          <div className="max-w-md space-y-4 max-md:col-span-2">
            <Logo line />
            <p className="text-lg text-mute">{t.footer.line}</p>
          </div>
          <nav aria-labelledby="footer-browse">
            <h2 id="footer-browse" className="mb-2 font-bold">{t.footer.browse}</h2>
            <ul>
              {primaryNav.slice(1, 6).map(({ path, label }) => (
                <li key={label}><Link href={`/${lang}${path}`} className={link}>{t.nav[label]}</Link></li>
              ))}
              <li><Link href={`/${lang}/about`} className={link}>{t.footer.about}</Link></li>
            </ul>
          </nav>
          <nav aria-labelledby="footer-library">
            <h2 id="footer-library" className="mb-2 font-bold">{t.footer.library}</h2>
            <ul>
              {personalNav.slice(0, 6).map(({ path, label }) => (
                <li key={label}><Link href={`/${lang}${path}`} className={link}>{t.nav[label]}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-snow/10 py-6">
          <a href="https://www.themoviedb.org" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center transition-opacity hover:opacity-80">
            {/* TMDB's approved logo, unmodified. A plain image: it needs no resizing. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/tmdb.svg" alt={t.footer.tmdbLink} width={108} height={14} loading="lazy" />
          </a>
          <p className="text-sm text-mute">{t.footer.attribution}</p>
          {/* Pages are made for each request, so the year is always the current one. */}
          <p className="text-sm text-mute">{fmt(t.footer.rights, { year: String(new Date().getFullYear()) })}</p>
          <Link href={`/${lang}/terms`} className={`${link} md:ms-auto`}>{t.terms.title}</Link>
          <Link href={`/${lang}/privacy`} className={link}>{t.privacy.title}</Link>
        </div>
      </div>
    </footer>
  );
}
