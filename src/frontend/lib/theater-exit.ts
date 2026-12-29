/**
 * Leaving the theater should put people back where they were. That is only certain when the theater was the very
 * next page after one of the site's own pages; otherwise its way out leads to the title's page.
 */
let known = false;
let visited: string[] = [];

/** Called by every page of the site itself. */
export function markSitePage() {
  known = true;
  visited = [];
}

/** Called by the theater for each title it opens. */
export function markTheater(title: string) {
  if (visited.at(-1) !== title) visited.push(title);
}

export const canGoBack = () => known && visited.length === 1;
