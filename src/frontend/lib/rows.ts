import type { RailConfig } from "@/frontend/config/rails";
import type { Locale } from "@/shared/i18n/config";
import type { TitleSummary } from "@/shared/types/title";

/** A row that ends up shorter than this asks for one more page. */
export const MIN_ROW = 14;
export const MAX_ROW = 20;

const keyOf = (title: TitleSummary) => `${title.type}-${title.id}`;

export interface Row {
  rail: RailConfig;
  titles: Promise<TitleSummary[]>;
}

/**
 * Popular titles top several TMDB lists at once, which would fill the homepage with the same posters.
 * So each title appears in the first row it belongs to and is skipped by the later ones.
 * "View all" always opens the complete list. Every row is requested at the same time;
 * a row that fails is skipped by the ones after it. `above` are titles the page shows before its rows.
 */
export function distinctRows(rails: RailConfig[], lang: Locale, above: TitleSummary[] = []): Row[] {
  let before: Promise<ReadonlySet<string>> = Promise.resolve(new Set(above.map(keyOf)));
  return rails.map((rail) => {
    const earlier = before;
    const first = rail.load(lang, 1);
    const titles = (async () => {
      const [{ results, totalPages }, shown] = await Promise.all([first, earlier]);
      const fresh = results.filter((title) => !shown.has(keyOf(title)));
      if (fresh.length < MIN_ROW && totalPages > 1) {
        const own = new Set(fresh.map(keyOf));
        // The first page is enough to show the row, so a failed second one is not an error.
        const more = await rail.load(lang, 2).catch(() => null);
        fresh.push(...(more?.results.filter((title) => !shown.has(keyOf(title)) && !own.has(keyOf(title))) ?? []));
      }
      return fresh.slice(0, MAX_ROW);
    })();
    before = titles.then(async (list) => new Set([...(await earlier), ...list.map(keyOf)]), () => earlier);
    return { rail, titles };
  });
}
