"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { button } from "@/frontend/components/ui/button";
import { useI18n } from "@/frontend/i18n/provider";
import { withQuery } from "@/frontend/lib/url";

interface Props {
  label: string;
  /** Values the form keeps but does not show, for example the search text. */
  keep?: Record<string, string | null>;
  /** Fields equal to these are left out of the address. */
  defaults?: Record<string, string>;
  /** Changes when the values change from outside, so Back and Reset refill the fields. */
  version: string;
  /** Shows the reset link. */
  active: boolean;
  className?: string;
  children: ReactNode;
}

/** Filters live in the address, so a filtered list can be shared, bookmarked and reached with Back. */
export function QueryForm({ label, keep = {}, defaults = {}, version, active, className = "", children }: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();

  const update = (form: HTMLFormElement) => {
    // A new filter starts again from page one, so the page number is not carried over.
    const fields = [...new FormData(form)].map(([name, value]) => [name, String(value)] as const).filter(([name, value]) => value !== defaults[name]);
    start(() => router.push(withQuery(pathname, Object.fromEntries(fields)), { scroll: false }));
  };

  return (
    <form key={version} action={pathname} aria-label={label} aria-busy={pending} onChange={(event) => update(event.currentTarget)} className={`items-end gap-x-3 gap-y-4 relative transition-opacity aria-busy:opacity-70 ${className}`}>
      {Object.entries(keep).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
      {children}
      {pending && <span aria-hidden="true" className="loading-line absolute! inset-x-0 -bottom-3" />}
      <noscript><button className={button("primary")}>{t.filters.apply}</button></noscript>
      {active && <Link href={withQuery(pathname, keep)} scroll={false} className={button("outline", "h-12")}>{t.filters.reset}</Link>}
    </form>
  );
}
