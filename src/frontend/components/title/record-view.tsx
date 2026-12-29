"use client";

import { useEffect } from "react";
import { recordView } from "@/frontend/hooks/use-library";
import type { CardTitle } from "@/shared/lib/card";
import { toSaved } from "@/shared/lib/library";

/** Adds an opened title to "Recently viewed". It stays in this browser. */
export function RecordView({ title }: { title: CardTitle }) {
  const { type, id } = title;
  useEffect(() => {
    recordView(toSaved(title));
    // Only a different title counts as a new view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, id]);
  return null;
}
