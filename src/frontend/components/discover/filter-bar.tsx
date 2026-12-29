"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { button } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { QueryForm } from "@/frontend/components/ui/query-form";
import { Select } from "@/frontend/components/ui/select";
import { Sheet } from "@/frontend/components/ui/sheet";
import { SheetSelect } from "@/frontend/components/ui/sheet-select";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { languageOptions, yearOptions } from "@/frontend/lib/filter-options";
import { RATING_OPTIONS, RUNTIME_OPTIONS, type DiscoverFilters, type SearchFilters } from "@/shared/lib/filters";
import { withQuery } from "@/frontend/lib/url";
import type { Genre } from "@/shared/types/title";

interface Props {
  filters: Omit<DiscoverFilters, "page"> | SearchFilters;
  genres: Genre[];
  /** The orders on offer. The first one is the default. */
  sorts: readonly SearchFilters["sort"][];
  /** The search text and type, on the search page. */
  keep?: Record<string, string | null>;
  /** False where every title has the same original language. */
  withLanguage?: boolean;
}

/** The filters in a row. On phones they wait in a sheet behind one button, beside the order. */
export function FilterBar({ filters, genres, sorts, keep, withLanguage = true }: Props) {
  const { lang, t } = useI18n();
  const any = { value: "", label: t.common.any };
  // Search results from TMDB carry no runtime, so that filter exists only where TMDB can apply it.
  const withRuntime = "maxRuntime" in filters;
  const chosen = [filters.genre, filters.year, filters.minRating, filters.language, withRuntime && filters.maxRuntime].filter(Boolean).length;
  const active = chosen > 0 || filters.sort !== sorts[0];
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const address = useSearchParams();
  const orders = sorts.map((s) => ({ value: s, label: t.filters.sorts[s] }));
  const sortBy = (sort: string) => router.push(withQuery(pathname, { ...Object.fromEntries(address), page: null, sort: sort === sorts[0] ? null : sort }), { scroll: false });

  const form = (className: string) => (
    <QueryForm
      label={t.filters.title}
      keep={keep}
      defaults={{ sort: sorts[0] }}
      version={JSON.stringify({ ...filters, page: 0 })}
      active={active}
      className={className}
    >
      <Select name="genre" label={t.filters.genre} defaultValue={filters.genre ?? ""} options={[any, ...genres.map((g) => ({ value: String(g.id), label: g.name }))]} />
      <Select name="year" label={t.filters.year} defaultValue={filters.year ?? ""} options={[any, ...yearOptions()]} />
      <Select name="rating" label={t.filters.rating} defaultValue={filters.minRating ?? ""} options={[any, ...RATING_OPTIONS.map((n) => ({ value: String(n), label: fmt(t.filters.ratingValue, { n }) }))]} />
      {withLanguage && <Select name="language" label={t.filters.language} defaultValue={filters.language ?? ""} options={[any, ...languageOptions(lang)]} />}
      {withRuntime && <Select name="runtime" label={t.filters.runtime} defaultValue={filters.maxRuntime ?? ""} options={[any, ...RUNTIME_OPTIONS.map((n) => ({ value: String(n), label: fmt(t.filters.runtimeValue, { n }) }))]} />}
      <Select name="sort" label={t.filters.sort} defaultValue={filters.sort} options={orders} />
    </QueryForm>
  );

  return (
    <>
      <div className="mb-8 grid grid-cols-2 gap-3 md:hidden noscript:hidden">
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={button("ghost", "min-h-12 backdrop-blur-none")}>
          <Icon name="settings" />{t.filters.title}{chosen > 0 && <span className="tabular-nums">({chosen})</span>}
        </button>
        <SheetSelect label={t.filters.sort} options={orders} value={filters.sort} onChoose={sortBy} />
      </div>
      {form(`mb-8 grid max-md:hidden max-md:noscript:grid grid-cols-2 md:grid-cols-3 ${withRuntime && withLanguage ? "xl:grid-cols-6" : "xl:grid-cols-5"} ${active ? "xl:grid-flow-col xl:grid-cols-none! xl:auto-cols-fr" : ""}`)}
      {open && (
        <Sheet title={t.filters.title} onClose={() => setOpen(false)}>
          {form("grid grid-cols-2 [&>label:last-of-type:nth-of-type(odd)]:col-span-2 [&>a]:col-span-2")}
          <button type="button" className={button("primary", "mt-4 min-h-12 w-full")} onClick={(event) => event.currentTarget.closest("dialog")?.close()}>{t.filters.show}</button>
        </Sheet>
      )}
    </>
  );
}
