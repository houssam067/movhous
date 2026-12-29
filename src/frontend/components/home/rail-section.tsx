import { Suspense } from "react";
import { TitleRail } from "@/frontend/components/title/title-rail";
import { RailSkeleton } from "@/frontend/components/ui/skeleton";
import { RetryButton } from "@/frontend/components/ui/retry-button";
import { cardEpisode, toCard } from "@/shared/lib/card";
import type { Row } from "@/frontend/lib/rows";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { formatEpisode } from "@/shared/i18n/format";
import { isTmdbError } from "@/backend/tmdb/errors";
import type { TitleSummary } from "@/shared/types/title";

interface Props {
  row: Row;
  lang: Locale;
  t: Dictionary;
  text?: string;
}

export function RailMessage({ name, failed, t }: { name: string; failed: boolean; t: Dictionary }) {
  return (
    <section className="page-x page-width">
      <h2 className="type-title mb-4 text-xl sm:text-2xl">{name}</h2>
      <div className="flex flex-wrap items-center gap-4 rounded-panel border border-line bg-pit px-5 py-4">
        <p className="me-auto">{failed ? t.errors.rail : t.rails.empty}</p>
        {failed && <RetryButton />}
      </div>
    </section>
  );
}

async function RailContent({ row, lang, t, text }: Props) {
  const { id, href } = row.rail;
  const name = t.rails[id as keyof Dictionary["rails"]];
  let titles: TitleSummary[] | null = null;
  try {
    titles = await row.titles;
  } catch (error) {
    if (!isTmdbError(error)) throw error;
    console.error(`[tmdb] rail "${id}": ${error.message}`);
  }
  if (!titles) return <RailMessage name={name} failed t={t} />;
  // A row with nothing in it is left out rather than shown empty.
  if (!titles.length) return null;
  return <TitleRail wide={row.rail.wide} title={name} text={text ?? t.railNotes[id]} href={`/${lang}${href}`} titles={titles.map((title) => ({ ...toCard(title), at: cardEpisode(title), note: title.episode && formatEpisode(lang, t, title.episode) }))} />;
}

/** Each row is streamed in when it is ready, and a failing one never takes the others with it. */
export function RailSection(props: Props) {
  return (
    <Suspense fallback={<RailSkeleton wide={props.row.rail.wide} label={props.t.common.loading} />}>
      <RailContent {...props} />
    </Suspense>
  );
}
