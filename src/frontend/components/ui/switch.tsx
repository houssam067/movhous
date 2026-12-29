"use client";

import { useHydrated } from "@/frontend/hooks/use-stored-value";
import { Icon, type IconName } from "./icons";

export function Switch({ icon, label, on, onChange, paired = false }: { icon: IconName; label: string; on: boolean; onChange: (on: boolean) => void; /** Two of them share the width of a phone. */ paired?: boolean }) {
  const ready = useHydrated();
  return (
    <button type="button" role="switch" aria-checked={on} disabled={!ready} onClick={() => onChange(!on)} className={`inline-flex min-h-11 items-center gap-2.5 rounded-full border border-snow/15 bg-ink px-4 font-semibold transition-colors hover:border-snow/50 ${paired ? "max-sm:justify-between max-sm:px-3 max-sm:text-start max-sm:text-sm max-sm:leading-tight max-sm:[&>svg]:hidden" : ""}`}>
      <Icon name={icon} />
      {label}
      <span aria-hidden="true" className={`relative h-6 w-10 shrink-0 rounded-full transition-colors motion-reduce:transition-none ${on ? "bg-accent" : "bg-snow/25"}`}>
        <span className={`absolute start-0.5 top-0.5 size-5 rounded-full bg-white transition-transform motion-reduce:transition-none ${on ? "translate-x-4 rtl:-translate-x-4" : ""}`} />
      </span>
    </button>
  );
}
