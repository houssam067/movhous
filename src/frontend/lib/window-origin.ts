import type { CardTitle } from "@/shared/lib/card";

interface Origin {
  element: Element;
  type: CardTitle["type"];
  id: number;
  poster: string | null;
  at: number;
}

/** A choice older than this did not open the window. */
const FRESH_MS = 8000;
let origin: Origin | null = null;

/** Remembers the artwork that was pressed, so the details window can grow out of it and shrink back into it. */
export const setOrigin = (element: Element, { type, id, poster }: CardTitle) => {
  origin = { element, type, id, poster, at: performance.now() };
};

/** The artwork that leads to the title at this address, if that is what opened it. */
export function originOf(pathname: string) {
  const [, , type, slug = ""] = pathname.split("/");
  const matches = origin?.type === type && origin?.id === parseInt(slug, 10) && performance.now() - origin.at < FRESH_MS;
  return matches ? origin : null;
}

/** Where that artwork is now, or null when it has gone or been scrolled away. */
export function originBox(element: Element): DOMRect | null {
  if (!element.isConnected) return null;
  const box = element.getBoundingClientRect();
  return box.width && box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth ? box : null;
}
