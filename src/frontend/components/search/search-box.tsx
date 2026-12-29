"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { button, chip, iconButton } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { TmdbImage } from "@/frontend/components/ui/tmdb-image";
import { useDismiss } from "@/frontend/hooks/use-dismiss";
import { addRecentSearch, clearRecentSearches, removeRecentSearch, useRecentSearches } from "@/frontend/hooks/use-recent-searches";
import { useSuggestions } from "@/frontend/hooks/use-suggestions";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import { personPath, titlePath } from "@/shared/lib/paths";
import { withQuery } from "@/frontend/lib/url";
import type { SearchType } from "@/backend/tmdb/search";
import type { SearchResult } from "@/shared/types/title";

const TYPES: SearchType[] = ["all", "movie", "tv", "actor", "director"];

/** The search field that opens inside the navigation: a combobox with live suggestions and recent searches. */
export function SearchBox({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const { lang, t } = useI18n();
  const router = useRouter();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [type, setType] = useState<SearchType>("all");
  const [highlight, setHighlight] = useState(-1);
  const recent = useRecentSearches();
  const { active, status, results, retry } = useSuggestions(open ? text : "", lang, type);
  const query = text.trim();
  const labels: Record<SearchType, string> = { all: t.common.all, movie: t.common.movies, tv: t.common.tv, actor: t.search.actors, director: t.search.directors };

  const close = useCallback((reason?: "escape" | "away") => {
    // The button only exists on screen, and can only take focus, once the field has gone.
    flushSync(() => {
      setOpen(false);
      setHighlight(-1);
    });
    if (reason === "escape") trigger.current?.focus();
  }, [setOpen]);
  useDismiss(root, open, close);

  useEffect(() => {
    if (open) input.current?.select();
  }, [open]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || target.closest("input, textarea, select, dialog[open]")) return;
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  const goTo = (href: string, remember: string, options?: { scroll: boolean }) => {
    if (remember) addRecentSearch(remember);
    close();
    router.push(href, options);
  };
  const searchFor = (value: string) => {
    const wanted = value.trim();
    if (wanted) goTo(withQuery(`/${lang}/search`, { q: wanted, type: type === "all" ? null : type }), wanted);
  };
  const openResult = (result: SearchResult) =>
    // A title opens in a window, so the page underneath keeps its place.
    result.type === "person" ? goTo(personPath(lang, result), query) : goTo(titlePath(lang, result), query, { scroll: false });

  // The last option opens the full results page.
  const optionCount = open && active && results.length ? results.length + 1 : 0;
  const optionId = (index: number) => `${id}-option-${index}`;

  const onInputKey = (event: React.KeyboardEvent) => {
    if (!optionCount || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    setHighlight((h) => (h === -1 && step === -1 ? optionCount - 1 : (h + step + optionCount) % optionCount));
  };

  return (
    <div ref={root} className={`flex items-center justify-end md:relative md:h-11 md:w-11 ${open ? "max-md:absolute max-md:inset-x-0 max-md:top-0 max-md:h-(--header) max-md:bg-pit max-md:px-3" : ""}`}>
      <button
        ref={trigger}
        type="button"
        hidden={open}
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-keyshortcuts="/"
        className={`${iconButton} scale-in`}
        aria-label={t.nav.search}
        title={t.search.hint}
      >
        <Icon name="search" className="size-6" />
      </button>

      {open && (
        <>
          <form
            role="search"
            className="search-field relative flex h-11 w-full items-center gap-1 overflow-hidden rounded-md border border-snow/40 bg-ink ps-3 md:absolute md:end-0 md:top-0 transition-[border-color,box-shadow] duration-200 focus-within:border-snow focus-within:shadow-[0_0_0_3px_rgb(255_255_255/0.16)] md:w-64"
            onSubmit={(event) => {
              event.preventDefault();
              if (highlight >= 0 && highlight < results.length && active) openResult(results[highlight]);
              else searchFor(text);
            }}
          >
            <Icon name="search" className="size-5" />
            <input
              ref={input}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              maxLength={100}
              autoFocus
              role="combobox"
              aria-label={t.search.placeholder}
              aria-expanded={optionCount > 0}
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              aria-activedescendant={highlight >= 0 && highlight < optionCount ? optionId(highlight) : undefined}
              placeholder={t.search.short}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setHighlight(-1);
              }}
              onKeyDown={onInputKey}
              className="h-full min-w-0 flex-1 bg-transparent px-2 placeholder:text-mute focus-visible:outline-none"
            />
            <button type="button" data-turn className={iconButton} aria-label={t.common.close} onClick={() => close("escape")}><Icon name="close" /></button>
            {active && status === "loading" && <span aria-hidden="true" className="loading-line absolute! inset-x-0 bottom-0" />}
          </form>

          <div className="drop lights-up absolute end-0 top-full max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-b-panel border border-line bg-pit p-3 shadow-2xl max-md:inset-x-0 md:top-13 md:w-100 md:rounded-panel">
            <div role="group" aria-label={t.search.typeLabel} className="tabs mb-2 flex gap-1.5 max-md:-mx-3 max-md:overflow-x-auto max-md:px-3">
              {TYPES.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={value === type}
                  onClick={() => {
                    setType(value);
                    setHighlight(-1);
                    input.current?.focus();
                  }}
                  className={`${chip} min-h-9! shrink-0 pointer-coarse:min-h-11! px-3! text-sm md:px-2.5!`}
                >
                  {labels[value]}
                </button>
              ))}
            </div>
            <p role="status" className="sr-only">
              {active && status === "done" && (results.length ? `${t.search.suggestions}: ${results.length}` : fmt(t.search.noSuggestions, { query }))}
            </p>

            <ul id={`${id}-list`} role="listbox" aria-label={t.search.suggestions} hidden={!optionCount} aria-busy={status === "loading"}>
              {optionCount > 0 && (
                <>
                  {results.map((result, i) => (
                    <li
                      key={`${result.type}-${result.id}`}
                      id={optionId(i)}
                      role="option"
                      aria-selected={i === highlight}
                      onClick={() => openResult(result)}
                      onPointerMove={() => i !== highlight && setHighlight(i)}
                      style={{ "--i": i } as CSSProperties}
                      className="drop flex cursor-pointer items-center gap-4 rounded-md p-1.5 transition-colors aria-selected:bg-raise"
                    >
                      <span className="relative h-18 w-12 shrink-0 overflow-hidden rounded-sm bg-raise">
                        <TmdbImage
                          kind={result.type === "person" ? "profile" : "poster"}
                          path={result.type === "person" ? result.profile : result.poster}
                          alt=""
                          sizes="3rem"
                          fallback={<span className="curtain absolute inset-0" />}
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-bold">{result.type === "person" ? result.name : result.title}</span>
                        <span className="block truncate text-sm text-mute">
                          {result.type === "person"
                            ? [t.search.person, t.person.departments[result.department]].filter(Boolean).join(t.common.comma)
                            : [result.type === "movie" ? t.common.movie : t.common.series, result.year].filter(Boolean).join(t.common.comma)}
                        </span>
                      </span>
                    </li>
                  ))}
                  <li
                    id={optionId(results.length)}
                    role="option"
                    aria-selected={highlight === results.length}
                    onClick={() => searchFor(text)}
                    onPointerMove={() => setHighlight(results.length)}
                    className="sticky -bottom-3 -mx-3 -mb-3 mt-1 cursor-pointer border-t border-line bg-pit px-6 py-4 font-bold aria-selected:bg-raise"
                  >
                    {fmt(t.search.allResults, { query })}
                  </li>
                </>
              )}
            </ul>

            {active && status === "loading" && !results.length && <p className="p-3 text-mute">{t.common.loading}</p>}
            {active && status === "done" && !results.length && <p className="p-3 text-mute">{fmt(t.search.noSuggestions, { query })}</p>}
            {active && status === "error" && (
              <div role="alert" className="flex flex-wrap items-center gap-4 p-3">
                <p className="me-auto">{t.search.error}</p>
                <button type="button" className={button("ghost")} onClick={retry}>{t.common.retry}</button>
              </div>
            )}

            {!active &&
              (recent.length ? (
                <section aria-labelledby={`${id}-recent`}>
                  <div className="flex items-center justify-between ps-2">
                    <h2 id={`${id}-recent`} className="font-bold">{t.search.recent}</h2>
                    <button type="button" className="min-h-11 px-2 text-sm font-semibold text-mute underline-offset-4 hover:text-snow hover:underline" onClick={() => { input.current?.focus(); clearRecentSearches(); }}>
                      {t.search.clearRecent}
                    </button>
                  </div>
                  <ul>
                    {recent.map((item) => (
                      <li key={item} className="flex items-center rounded-md hover:bg-raise">
                        <button type="button" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 px-2 text-start" onClick={() => searchFor(item)}>
                          <Icon name="history" className="size-5 text-mute" />
                          <span dir="auto" className="truncate">{item}</span>
                        </button>
                        <button type="button" className={iconButton} aria-label={fmt(t.search.removeRecent, { query: item })} onClick={() => { input.current?.focus(); removeRecentSearch(item); }}>
                          <Icon name="close" className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : (
                <p className="p-3 text-mute">{t.search.startText}</p>
              ))}
          </div>
        </>
      )}
    </div>
  );
}
