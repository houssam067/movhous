import "server-only";
import { NextResponse } from "next/server";
import { alertLater, kindOf } from "@/backend/alert";
import { isTmdbError } from "@/backend/tmdb/errors";

const STATUS = {
  "missing-credentials": 503,
  "invalid-credentials": 503,
  "not-found": 404,
  "rate-limited": 429,
  "unavailable": 502,
  "bad-request": 400,
} as const;

/** Tells the browser what kind of failure it was, never the details. */
export function apiError(error: unknown) {
  const kind = isTmdbError(error) ? error.kind : "unavailable";
  if (!isTmdbError(error)) console.error(error);
  // A title that is not there or a short pause of TMDB is normal. These are not.
  if (!isTmdbError(error)) alertLater("site data", kindOf(error));
  else if (kind === "missing-credentials" || kind === "invalid-credentials" || kind === "rate-limited") alertLater("TMDB", kind);
  return NextResponse.json({ error: kind }, { status: STATUS[kind], headers: { "Cache-Control": "no-store" } });
}
