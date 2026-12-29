export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
/** Remembers the visitor's language choice. It holds nothing else. */
export const LOCALE_COOKIE = "rideau_lang";

export const isLocale = (value: string | undefined): value is Locale => locales.includes(value as Locale);

/** The language tag TMDB expects for each interface language. */
export const tmdbLanguage: Record<Locale, string> = { en: "en-US", ar: "ar-SA" };

/** For dates, numbers and names. Arabic pages use the same digits everywhere, also where a number is simply printed. */
export const intlTag: Record<Locale, string> = { en: "en", ar: "ar-u-nu-latn" };

export const isRtl = (lang: string) => lang === "ar";

/** What the language switch shows, and its name for screen readers: each in its own language. */
export const languageLabels: Record<Locale, { short: string; name: string }> = {
  en: { short: "EN", name: "EN, Switch to English" },
  ar: { short: "العربية", name: "العربية، التبديل إلى العربية" },
};

/** The start of an address on this site, for a path such as "/ar/movies". */
export const LOCALE_PATH = new RegExp(`^/(${locales.join("|")})(?=[/?]|$)`);
