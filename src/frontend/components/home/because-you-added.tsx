"use client";

import { TitleRail } from "@/frontend/components/title/title-rail";
import { leaveOut, useSources, useSuggested, useSuggestionsOn } from "@/frontend/hooks/use-for-you";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { seedKey } from "@/shared/lib/recommend";

const SHOWN = 20;

/** Titles close to the one that was added or followed last. Not there without lists, or when suggestions are off. */
export function BecauseYouAdded() {
  const { lang, t } = useI18n();
  const on = useSuggestionsOn();
  const { sources, known } = useSources();
  const last = sources.filter((s) => s.kind === "added" || s.kind === "followed").sort((a, b) => b.title.savedAt - a.title.savedAt).slice(0, 1);
  const { results } = useSuggested(on ? last : [], lang);
  // The title of the row belongs to the answer that is shown, also while the next one is on its way.
  const source = sources.find((s) => seedKey(s.title) === results[0]?.from);
  const titles = leaveOut(results, known).slice(0, SHOWN);
  if (!source || !titles.length) return null;
  return <TitleRail title={fmt(t.forYou[source.kind], { title: source.title.title })} href={`/${lang}/for-you`} titles={titles} />;
}
