/** The ratings map and its placeholder share these, so that nothing moves when the ratings arrive. */

/** How many seasons are there before "Show all seasons". */
export const SEASONS_SHOWN = 10;

/** Only the map scrolls sideways. The scroll padding keeps a focused square clear of the season labels. */
export const scroller = "relative overflow-x-auto overscroll-x-contain scroll-ps-22 pb-2 pt-1 sm:scroll-ps-38";
/** The season and its average. They stay in place while the squares move under them. */
export const corner = "sticky start-0 z-1 w-22 min-w-22 p-0 pb-1 pe-4 text-start font-normal sm:w-38 sm:min-w-38 group-data-scrolled/map:bg-ink";
export const head = "h-7 align-top text-sm text-mute";
export const range = "w-18 min-w-18 p-0 pb-1 pe-3 text-start text-sm font-normal tabular-nums text-mute";
export const cell = "p-0 pb-1 pe-1";
export const square = "grid size-10 place-items-center rounded-md text-sm font-bold tabular-nums pointer-coarse:size-11";
/** Seasons of several lines stand a little apart. */
export const mapRow = (apart: boolean) => (apart ? "[&>*]:pt-4" : "");
