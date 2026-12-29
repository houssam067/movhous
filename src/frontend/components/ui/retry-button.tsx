"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useI18n } from "@/frontend/i18n/provider";
import { button } from "./button";

/** Asks the server to render the page again. Failed TMDB requests are never cached, so this is a real retry. */
export function RetryButton() {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" className={button("ghost")} disabled={pending} onClick={() => start(() => router.refresh())}>
      {pending && <span aria-hidden="true" className="spinner size-4 rounded-full border-2 border-snow/30 border-t-snow" />}
      {pending ? t.common.loading : t.common.retry}
    </button>
  );
}
