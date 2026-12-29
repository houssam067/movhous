import "server-only";
import { notFound } from "next/navigation";
import { getDictionary } from "@/shared/i18n";
import { isLocale } from "@/shared/i18n/config";

/** Reads and checks the language of a route. */
export async function pageI18n(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return { lang, t: getDictionary(lang) };
}
