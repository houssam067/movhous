interface Span {
  start: number;
  end: number;
}

/**
 * Where a row should scroll to for its next or previous page, so that a whole item stands at the start.
 * Going forward, the first item that was cut off leads the new page. Going back, the page ends with the
 * item before the current first one.
 */
export function pageTarget(items: Span[], view: { left: number; width: number; inset: number }, direction: 1 | -1): number {
  const from = view.left + view.inset;
  const to = view.left + view.width - view.inset;
  // Half a pixel of rounding never counts as cut off.
  if (direction === 1) {
    const next = items.find((item) => item.end > to + 1 && item.start > from + 1);
    return next ? next.start - view.inset : view.left + view.width;
  }
  const before = items.findLast((item) => item.start < from - 1);
  if (!before) return 0;
  const first = items.find((item) => item.start >= before.end - (to - from) - 1);
  // An item wider than the view does not fit whole, so the page starts with it.
  return Math.max(0, Math.min(first?.start ?? before.start, before.start) - view.inset);
}
