"use client";

import Link from "next/link";
import { button } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import { useI18n } from "@/frontend/i18n/provider";

export default function NotFound() {
  const { lang, t } = useI18n();
  return (
    <Notice as="h1" title={t.errors.notFoundTitle} text={t.errors.notFoundText}>
      <Link href={`/${lang}`} className={button("primary")}>{t.common.backHome}</Link>
      <Link href={`/${lang}/search`} className={button("ghost")}>{t.nav.search}</Link>
    </Notice>
  );
}
