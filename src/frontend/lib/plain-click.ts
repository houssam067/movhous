import type { MouseEvent } from "react";

/** A press that opens a link here, not in a new tab or window. */
export const plainClick = (event: MouseEvent) => event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
