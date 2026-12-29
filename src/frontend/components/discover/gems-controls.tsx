"use client";

import { QueryForm } from "@/frontend/components/ui/query-form";
import { Select } from "@/frontend/components/ui/select";
import { GEM_OPTIONS, gemSteps, type GemsCriteria } from "@/shared/config/gems";
import { formatNumber, formatRating } from "@/shared/i18n/format";
import { useI18n } from "@/frontend/i18n/provider";

const KEYS = ["minRating", "minVotes", "maxVotes", "maxPopularity"] as const;

/** Lets visitors move the limits that decide what counts as a hidden gem. */
export function GemsControls({ criteria, defaults, keep }: { criteria: GemsCriteria; defaults: GemsCriteria; keep: Record<string, string | null> }) {
  const { lang, t } = useI18n();
  return (
    <QueryForm
      label={t.gems.adjust}
      keep={keep}
      defaults={Object.fromEntries(KEYS.map((key) => [GEM_OPTIONS[key].param, String(defaults[key])]))}
      version={JSON.stringify([criteria, keep])}
      active={KEYS.some((key) => criteria[key] !== defaults[key])}
      className="mt-5 grid grid-cols-2 lg:grid-cols-[repeat(4,1fr)_auto]"
    >
      {KEYS.map((key) => (
        <Select
          key={key}
          name={GEM_OPTIONS[key].param}
          label={t.gems.limits[key]}
          defaultValue={criteria[key]}
          options={gemSteps(key, defaults).map((step) => ({ value: String(step), label: key === "minRating" ? formatRating(lang, step) : formatNumber(lang, step) }))}
        />
      ))}
    </QueryForm>
  );
}
