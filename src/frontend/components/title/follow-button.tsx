"use client";

import { useState } from "react";
import { button } from "@/frontend/components/ui/button";
import { useFollowActions, useIsFollowed } from "@/frontend/hooks/use-follows";
import { useI18n } from "@/frontend/i18n/provider";
import type { CardTitle } from "@/shared/lib/card";

/** The outline fills with red, and the bell rings. The button's aria-pressed decides. */
function FollowIcon() {
  const bell = "M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4";
  return (
    <svg viewBox="0 0 24 24" className="follow-icon size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={bell} />
      <path d={bell} className="save-heart-fill fill-accent stroke-accent" />
    </svg>
  );
}

/** Like the other list buttons: the label stays, aria-pressed and the filled bell say that it is on. */
export function FollowButton({ title }: { title: CardTitle }) {
  const { t } = useI18n();
  const followed = useIsFollowed(title.id);
  const { toggle } = useFollowActions();
  /** Only a click rings it, not a series that was followed before. */
  const [clicked, setClicked] = useState(false);
  return (
    <button type="button" className={button("ghost")} aria-pressed={followed} data-rung={clicked && followed ? "" : undefined} onClick={() => { setClicked(!followed); toggle(title); }}>
      <FollowIcon />
      {t.follows.follow}
    </button>
  );
}
