import "server-only";
import type { ReactNode } from "react";
import { button } from "@/frontend/components/ui/button";
import { Notice } from "@/frontend/components/ui/notice";
import { RetryButton } from "@/frontend/components/ui/retry-button";
import type { Dictionary } from "@/shared/i18n";
import { isTmdbError } from "@/backend/tmdb/errors";

type Loaded<T> = { ok: true; data: T } | { ok: false; notice: ReactNode; credentials: boolean };

/** Runs a TMDB request for a page. On failure it gives the message to show instead of the content. */
export async function load<T>(t: Dictionary, request: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await request() };
  } catch (error) {
    if (!isTmdbError(error)) throw error;
    console.warn(`[tmdb] ${error.kind}${error.status ? ` (${error.status})` : ""}: ${error.message}`);
    const missing = error.kind === "missing-credentials";
    if (missing || error.kind === "invalid-credentials") {
      return {
        ok: false,
        credentials: true,
        notice: (
          <Notice
            kind="error"
            as="h1"
            title={missing ? t.errors.setupTitle : t.errors.credentialsTitle}
            text={missing ? t.errors.setupText : t.errors.credentialsText}
          >
            <a
              className={button("primary")}
              href="https://www.themoviedb.org/settings/api"
              target="_blank"
              rel="noopener"
            >
              {t.errors.setupLink}
            </a>
            <RetryButton />
          </Notice>
        ),
      };
    }
    return {
      ok: false,
      credentials: false,
      notice: (
        <Notice kind="error" as="h1" title={t.errors.title} text={t.errors.text}>
          <RetryButton />
        </Notice>
      ),
    };
  }
}