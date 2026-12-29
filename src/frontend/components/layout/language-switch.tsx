"use client";

import type { CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { languageLabels, LOCALE_COOKIE, LOCALE_PATH, locales } from "@/shared/i18n/config";
import { useI18n } from "@/frontend/i18n/provider";

const box = "inline-flex h-11 items-center justify-center";

export function LanguageSwitch({ className = "" }: { className?: string }) {
  const { lang, t } = useI18n();
  const pathname = usePathname();

  const [chosen, setChosen] = useState(lang);

  return (
    <div role="group" aria-label={t.nav.language} className={`relative items-center font-bold ${className}`}>
      {locales.map((code, i) => (
        <span key={code} className="inline-flex items-center">
          {i > 0 && <span aria-hidden="true" className="h-3.5 w-px bg-snow/35" />}
          {code === lang ? (
            <span aria-current="true" className={`${box} ${code === "ar" ? "w-14 pointer-coarse:w-16" : "w-9 pointer-coarse:w-11"}`}>
              {languageLabels[code].short}
            </span>
          ) : (
            // A full page load, because the language of the whole document changes.
            <a
              href={pathname.replace(LOCALE_PATH, `/${code}`)}
              hrefLang={code}
              lang={code}
              aria-label={languageLabels[code].name}
              title={languageLabels[code].name.split(/[,،] /)[1]}
              className={`${box} ${code === "ar" ? "w-14 pointer-coarse:w-16" : "w-9 pointer-coarse:w-11"} text-snow/80 transition-colors hover:text-snow`}
              onClick={(event) => {
                setChosen(code);
                document.cookie = `${LOCALE_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
                event.currentTarget.href = event.currentTarget.pathname + window.location.search;
              }}
            >
              {languageLabels[code].short}
            </a>
          )}
        </span>
      ))}
      <span aria-hidden="true" className="language-mark absolute bottom-2 start-2 h-0.5 w-5 pointer-coarse:start-3 rounded-full bg-accent" data-wide={chosen === "ar" || undefined} style={{ "--at": locales.indexOf(chosen) } as CSSProperties} />
    </div>
  );
}
