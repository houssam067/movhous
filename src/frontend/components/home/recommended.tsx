"use client";

import { TitleRail } from "@/frontend/components/title/title-rail";
import { leaveOut, useSources, useSuggested, useSuggestionsOn } from "@/frontend/hooks/use-for-you";
import { useI18n } from "@/frontend/i18n/provider";

const SHOWN = 20;

/** Titles close to what this browser remembers. Nobody else's choices are involved, so a new visitor has no such row. */
export function Recommended() {
  const { lang, t } = useI18n();
  const on = useSuggestionsOn();
  const { sources, known } = useSources();
  const { results } = useSuggested(on ? sources : [], lang);
  const titles = leaveOut(results, known).slice(0, SHOWN);
  // An extra: without an answer the row is simply not there.
  if (!titles.length) return null;
  return <TitleRail title={t.film.recommended} text={t.film.recommendedNote} href={`/${lang}/for-you`} titles={titles} />;
}
