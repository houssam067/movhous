import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { AccountSync } from "@/frontend/components/account/sync";
import { MotionProvider } from "@/frontend/components/motion/motion-provider";
import { Touches } from "@/frontend/components/motion/touches";
import { Toaster } from "@/frontend/components/ui/toaster";
import { VisitCounter } from "@/frontend/components/visit-counter";
import { getDictionary } from "@/shared/i18n";
import { isLocale, isRtl } from "@/shared/i18n/config";
import { I18nProvider } from "@/frontend/i18n/provider";
import { siteUrl } from "@/shared/lib/metadata";
import { SESSION_COOKIE } from "@/backend/accounts/session";
import { THEME_COOKIE, toTheme } from "@/frontend/lib/theme";
import "@/frontend/styles/globals.css";

/**
 * The basic letters are asked for in the first line of the page, so titles are not drawn in another typeface first
 * and then moved. Rarer letters come from the same family in globals.css, only when a page uses them.
 */
const archivo = localFont({
  src: "../../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
  variable: "--font-archivo",
  adjustFontFallback: false,
});

/** Archivo has no Arabic letters. This one has the same widths and weights, and is only loaded where the page is Arabic. */
const arabic = localFont({
  src: "../../../node_modules/@fontsource-variable/noto-sans-arabic/files/noto-sans-arabic-arabic-wdth-normal.woff2",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62.5% 100%" }],
  variable: "--font-arabic",
  adjustFontFallback: false,
  preload: false,
});

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(siteUrl()),
    title: { template: "%s | MOVhous", default: "MOVhous" },
    applicationName: "MOVhous",
    appleWebApp: { capable: true, title: "MOVhous", statusBarStyle: "black" },
    // A year or a rating is not a phone number.
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = { themeColor: "#080808", colorScheme: "dark light", viewportFit: "cover" };

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  // Pages are rendered per request while TMDB responses are cached for hours. Building the site
  // therefore needs no credentials, and a TMDB outage during a build is never frozen into a page.
  await connection();
  const t = getDictionary(lang);
  // From a cookie rather than a script, so the first paint already has the right colours.
  const jar = await cookies();
  const theme = toTheme(jar.get(THEME_COOKIE)?.value);

  return (
    <html lang={lang} dir={isRtl(lang) ? "rtl" : "ltr"} className={isRtl(lang) ? `${archivo.variable} ${arabic.variable}` : archivo.variable} data-theme={theme} data-scroll-behavior="smooth">
      <body className="flex flex-col font-sans antialiased">
        <I18nProvider lang={lang} dictionary={t}>
          <MotionProvider>
          <a href="#content" className="fixed start-4 top-2 z-50 -translate-y-24 rounded-md bg-snow px-5 py-3 font-bold text-ink focus:translate-y-0">
            {t.nav.skip}
          </a>
          {children}
          <Toaster />
          <Touches />
          <AccountSync signedIn={jar.has(SESSION_COOKIE)} />
          </MotionProvider>
        </I18nProvider>
        <VisitCounter />
      </body>
    </html>
  );
}
