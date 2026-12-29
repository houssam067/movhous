"use client";

import { useEffect } from "react";
import { button } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import { useI18n } from "@/frontend/i18n/provider";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  useEffect(() => console.error(error), [error]);
  return (
    <Notice kind="error" as="h1" title={t.errors.title} text={t.errors.text}>
      <button type="button" className={button("primary")} onClick={() => retry()}>{t.common.retry}</button>
    </Notice>
  );
}
