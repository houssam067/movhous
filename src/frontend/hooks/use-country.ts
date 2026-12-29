"use client";

import { useI18n } from "@/frontend/i18n/provider";
import { COUNTRY_KEY, defaultCountry, parseCountry, regionOf } from "@/shared/lib/watch";
import { createStoredValue, useHydrated, useStoredValue } from "./use-stored-value";

const store = createStoredValue<string>(COUNTRY_KEY, parseCountry);

export const saveCountry = (code: string) => store.set(() => code);

/** The visitor's own choice, then the region of the browser's language, then a default for the site's language. */
export function useCountry(): string {
  const { lang } = useI18n();
  const saved = useStoredValue(store, (code) => code);
  const hydrated = useHydrated();
  return saved || (hydrated && regionOf(navigator.languages)) || defaultCountry[lang];
}
