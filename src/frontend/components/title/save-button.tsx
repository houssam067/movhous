"use client";

import { useState } from "react";
import { button, compactAction } from "@/frontend/components/ui/button";
import { useIsSaved, useLibraryActions } from "@/frontend/hooks/use-library";
import { fmt } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";
import { toSaved } from "@/shared/lib/library";

interface Props {
  title: CardTitle;
  list: "favorites" | "watchlist";
  /** "icon" is a round button; "poster" is the one on top of a poster; the others show their label. */
  look?: "icon" | "poster" | "ghost" | "outline";
  /** On phones only the icon is drawn, so a row of these fits on one line. */
  compact?: boolean;
}

export const roundAction =
  "icon-button relative inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-snow/40 bg-ink/60 text-snow press hover:border-snow hover:bg-ink";
/** Drawn smaller than the 44 pixels it answers to, so it does not cover the artwork. */
const posterAction =
  "icon-button relative isolate inline-flex size-11 items-center justify-center rounded-full text-snow press before:absolute before:inset-1 before:-z-10 before:rounded-full before:border before:border-snow/30 before:bg-ink/75 before:transition-colors hover:before:border-snow hover:before:bg-ink aria-pressed:before:border-accent aria-pressed:before:bg-accent";

/** Both states are in the drawing, so styles can carry one into the other. The button's aria-pressed decides. */
function SaveIcon({ favorite }: { favorite: boolean }) {
  const heart = "M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z";
  return (
    <span className="save-icon">
      <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={favorite ? 2 : 2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {favorite ? (
          <>
            <path d={heart} />
            <path d={heart} className="save-heart-fill fill-accent stroke-accent" />
          </>
        ) : (
          <>
            <path className="save-plus" d="M12 5v14M5 12h14" />
            <path className="save-check" pathLength={1} d="m5 12.5 4.5 4.5L19 7.5" />
          </>
        )}
      </svg>
    </span>
  );
}

/** The label never changes: aria-pressed tells assistive technology, and the icon tells everyone else. */
export function SaveButton({ title, list, look = "icon", compact }: Props) {
  const { t } = useI18n();
  const saved = useIsSaved(list, title);
  const { toggle } = useLibraryActions();
  /** True from a click that saved until the next click. Titles that were saved before do not celebrate. */
  const [clicked, setClicked] = useState(false);
  const favorite = list === "favorites";
  const text = favorite ? t.actions.favorite : t.actions.myList;
  const celebrate = clicked && saved ? "just-saved" : "";
  const onClick = () => {
    setClicked(!saved);
    toggle(list, toSaved(title));
  };

  if (look === "icon" || look === "poster") {
    const label = fmt(favorite ? t.actions.addFavoriteOf : t.actions.addWatchlistOf, { title: title.title });
    return (
      <button type="button" className={`${look === "icon" ? roundAction : posterAction} ${celebrate}`} aria-pressed={saved} aria-label={label} title={text} onClick={onClick}>
        <SaveIcon favorite={favorite} />
      </button>
    );
  }
  return (
    <button type="button" className={button(look, `${celebrate} ${compact ? compactAction : ""}`)} aria-pressed={saved} onClick={onClick}>
      <SaveIcon favorite={favorite} />
      <span className="label">{text}</span>
    </button>
  );
}
