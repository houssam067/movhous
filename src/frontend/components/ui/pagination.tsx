import Link from "next/link";
import type { Dictionary } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import { fmt, formatNumber } from "@/shared/i18n/format";
import { button } from "./button";
import { Icon } from "./icons";

interface Props {
  page: number;
  totalPages: number;
  href: (page: number) => string;
  lang: Locale;
  t: Dictionary;
}

export function Pagination({ page, totalPages, href, lang, t }: Props) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={t.common.pagination} className="mt-14 flex flex-wrap items-center justify-center gap-4">
      {page > 1 && <Link rel="prev" href={href(page - 1)} className={button("ghost")}><Icon name="left" />{t.common.previous}</Link>}
      <p className="text-mute">{fmt(t.common.page, { page: formatNumber(lang, page), total: formatNumber(lang, totalPages) })}</p>
      {page < totalPages && <Link rel="next" href={href(page + 1)} className={button("ghost")}>{t.common.next}<Icon name="right" /></Link>}
    </nav>
  );
}
