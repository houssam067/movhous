import type { Locale } from "@/shared/i18n/config";
import { languageName } from "@/shared/i18n/format";
import { FIRST_YEAR, LANGUAGE_OPTIONS } from "@/shared/lib/filters";

export function yearOptions() {
  const last = new Date().getFullYear() + 2;
  return Array.from({ length: last - FIRST_YEAR + 1 }, (_, i) => String(last - i)).map((y) => ({ value: y, label: y }));
}

export const languageOptions = (lang: Locale) =>
  LANGUAGE_OPTIONS.map((code) => ({ value: code, label: languageName(lang, code) }))
    .map((o) => ({ ...o, label: o.label[0].toLocaleUpperCase(lang) + o.label.slice(1) }))
    .sort((a, b) => a.label.localeCompare(b.label, lang));
