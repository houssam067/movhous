"use client";

import { useState } from "react";
import { useI18n } from "@/frontend/i18n/provider";

/** Longer texts start folded, so the filmography stays within reach. */
const FOLD_AT = 700;

export function Biography({ text, lang }: { text: string; lang?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const long = text.length > FOLD_AT;
  return (
    <>
      <p lang={lang} className={`max-w-[75ch] text-pretty text-snow/90 ${long && !open ? "line-clamp-7" : "whitespace-pre-line"}`}>{text}</p>
      {long && (
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="mt-2 min-h-11 font-bold underline decoration-accent decoration-2 underline-offset-4 hover:text-mute">
          {open ? t.person.readLess : t.person.readMore}
        </button>
      )}
    </>
  );
}
