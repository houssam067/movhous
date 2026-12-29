"use client";

import { button, field } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { addRecentSearch } from "@/frontend/hooks/use-recent-searches";
import { useI18n } from "@/frontend/i18n/provider";

/** A plain form, so searching works before (and without) JavaScript. */
export function SearchForm({ query, type }: { query: string; type: string }) {
  const { lang, t } = useI18n();
  return (
    <form
      role="search"
      action={`/${lang}/search`}
      className="flex max-w-3xl gap-2.5 sm:gap-3"
      onSubmit={(event) => {
        const value = String(new FormData(event.currentTarget).get("q") ?? "").trim();
        if (value) addRecentSearch(value);
      }}
    >
      <input
        key={query}
        type="search"
        name="q"
        defaultValue={query}
        required
        maxLength={100}
        aria-label={t.search.placeholder}
        placeholder={t.search.placeholder}
        className={`${field} h-13! min-w-0 flex-1 text-ellipsis px-4 font-normal! placeholder:text-mute sm:px-5 sm:text-lg`}
      />
      {type !== "all" && <input type="hidden" name="type" value={type} />}
      <button type="submit" className={button("primary", "h-13 shrink-0 max-sm:w-13 max-sm:px-0")}><Icon name="search" /><span className="max-sm:sr-only">{t.search.submit}</span></button>
    </form>
  );
}
