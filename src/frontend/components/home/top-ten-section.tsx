import { Suspense } from "react";
import { RailSkeleton } from "@/frontend/components/ui/skeleton";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { toCard } from "@/shared/lib/card";
import { isTmdbError } from "@/backend/tmdb/errors";
import { getTrending } from "@/backend/tmdb/lists";
import type { MediaType } from "@/shared/types/title";
import { RailMessage } from "./rail-section";
import { TopTen } from "./top-ten";

interface Props {
  type: MediaType;
  lang: Locale;
  t: Dictionary;
}

async function Content({ type, lang, t }: Props) {
  let lists: Parameters<typeof TopTen>[0]["lists"] | null = null;
  try {
    const [day, week] = await Promise.all([getTrending(lang, type, "day"), getTrending(lang, type, "week")]);
    lists = { day: day.results.slice(0, 10).map(toCard), week: week.results.slice(0, 10).map(toCard) };
  } catch (error) {
    if (!isTmdbError(error)) throw error;
    console.error(`[tmdb] top 10 ${type}: ${error.message}`);
  }
  if (!lists?.day.length || !lists.week.length) return <RailMessage name={t.top10[type].week} failed={!lists} t={t} />;
  return <TopTen type={type} lists={lists} />;
}

export function TopTenSection(props: Props) {
  return (
    <Suspense fallback={<RailSkeleton ranked label={props.t.common.loading} />}>
      <Content {...props} />
    </Suspense>
  );
}
