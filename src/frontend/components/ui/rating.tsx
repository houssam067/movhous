import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { fmt, formatRating } from "@/shared/i18n/format";
import { Icon } from "./icons";

export function Rating({ value, lang, t }: { value: number | null; lang: Locale; t: Dictionary }) {
  if (value === null) return <span>{t.common.notRated}</span>;
  const text = formatRating(lang, value);
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <Icon name="star" className="size-4" />
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{fmt(t.common.rated, { rating: text })}</span>
    </span>
  );
}
